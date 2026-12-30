using System.Security.Cryptography;
using SportHub.Application.Abstractions;
using SportHub.Application.Exceptions;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;

namespace SportHub.Application.Features.Uc04BookOnline;

/// <summary>UC-04 Đặt sân trực tuyến (FR-004, 005, 006).</summary>
public class BookOnlineUseCase
{
    /// <summary>Số lần thử khi trùng mã nhận sân vừa sinh.</summary>
    public const int MaxAttempts = 5;

    private readonly IBookingRepository _bookings;
    private readonly IAccountLock _accountLock;
    private readonly IUnitOfWork _uow;
    private readonly IQrSigner _qrSigner;
    private readonly IEventPublisher _events;
    private readonly IClock _clock;

    public BookOnlineUseCase(IBookingRepository bookings, IAccountLock accountLock, IUnitOfWork uow,
        IQrSigner qrSigner, IEventPublisher events, IClock clock)
    {
        _bookings = bookings;
        _accountLock = accountLock;
        _uow = uow;
        _qrSigner = qrSigner;
        _events = events;
        _clock = clock;
    }

    /// <summary>Kiểm đơn đang chọn và tính tiền dự kiến; không khóa sân, không lưu gì (BR-007).</summary>
    public async Task<BookingQuote> ValidateAsync(Guid userId, DateOnly playDate,
        IReadOnlyCollection<CourtSelection> selections, CancellationToken ct = default)
    {
        var tier = await GetTierAsync(userId, playDate, ct);
        var activeSlots = await _bookings.ListActiveSlotsAsync(playDate, ct);
        var order = await BuildOrderAsync(userId, playDate, tier, selections, activeSlots, null, ct);

        var taken = activeSlots.Select(s => (s.CourtId, s.SlotHour)).ToHashSet();
        if (selections.Any(s => s.SlotHours.Any(h => taken.Contains((s.CourtId, h)))))
            throw new DomainException(ErrorCodes.SlotJustTaken);

        return new BookingQuote(playDate, tier.ToString().ToUpperInvariant(),
            order.Items.Sum(i => i.Subtotal), order.Items.Sum(i => i.DepositAmount),
            order.Items.Select(i => new BookingQuoteItem(i.CourtId, i.StartTime, i.EndTime, i.Subtotal)).ToList());
    }

    /// <summary>
    /// Tạo đơn khi khách xác nhận đã thanh toán: kiểm lại từ đầu, khóa ô, cấp mã, lưu chứng từ trong một giao dịch.
    /// UC-05 gọi hàm này. Gọi lại đúng <paramref name="qrReference"/> đã trả thì nhận đơn cũ, không thu thêm. Trùng ô thì ném <see cref="SlotAlreadyTakenException"/> và không thu tiền.
    /// </summary>
    public Task<BookingOrder> CreateAsync(Guid userId, DateOnly playDate,
        IReadOnlyCollection<CourtSelection> selections, bool payInFull, string qrReference, DateTimeOffset qrIssuedAt,
        CancellationToken ct = default)
        => RunInTransactionAsync(async () =>
        {
            var tier = await GetTierAsync(userId, playDate, ct);
            // Khóa trước rồi mới đọc ô đã đặt, nếu không hai tab vẫn lọt BR-006 (file 04 mục 5)
            if (tier == MembershipTier.Free) await _accountLock.LockAsync(userId, ct);
            await _bookings.LockCourtsAsync(selections.Select(s => s.CourtId), ct);

            // Tra sau khi khóa: hai lần bấm cùng lúc thì lần sau thấy đơn của lần trước
            if (await _bookings.FindOrderByQrReferenceAsync(userId, qrReference, ct) is { } paid)
                return paid;

            var activeSlots = await _bookings.ListActiveSlotsAsync(playDate, ct);
            var order = await BuildOrderAsync(userId, playDate, tier, selections, activeSlots, qrIssuedAt, ct);
            await AddPaidOrderAsync(order, payInFull, qrReference, ct);
            return order;
        }, ct);

    /// <summary>Chạy việc tạo đơn trong một giao dịch, trùng mã nhận sân thì chạy lại. UC-10 dùng chung.</summary>
    internal async Task<BookingOrder> RunInTransactionAsync(Func<Task<BookingOrder>> createOrder, CancellationToken ct)
    {
        for (var attempt = 1; ; attempt++)
        {
            await _uow.BeginTransactionAsync(ct);
            try
            {
                var order = await createOrder();
                await _uow.CommitAsync(ct);
                return order;
            }
            catch (CheckInCodeTakenException) when (attempt < MaxAttempts)
            {
                await _uow.RollbackAsync(CancellationToken.None); // lần sau sinh mã khác
            }
            catch
            {
                await _uow.RollbackAsync(CancellationToken.None);
                throw;
            }
        }
    }

    /// <summary>Ghi nhận tiền, cấp mã nhận sân và chứng từ cho đơn vừa tạo; gọi trong giao dịch. UC-10 dùng chung.</summary>
    internal async Task AddPaidOrderAsync(BookingOrder order, bool payInFull, string? qrReference,
        CancellationToken ct, Guid? actorUserId = null)
    {
        var courtNumbers = await _bookings.GetCourtNumbersAsync(ct);
        order.ConfirmPayment(payInFull,
            BookingOrder.BuildCheckInCode(order.Items.Select(i => courtNumbers[i.CourtId]).ToList(),
                RandomNumberGenerator.GetInt32(100_000)),
            _qrSigner.Sign(order.Id, order.Items.Max(i => i.EndTime)));

        var txType = payInFull ? TransactionType.FullPay : TransactionType.DepositPay;
        var paidAmount = order.Items.Sum(i => i.ItemPaidAmount);
        _bookings.Add(order, new PaymentTransaction(
            txType, paidAmount, order.CreatedAt, bookingOrderId: order.Id, qrReference: qrReference));
        await _events.PublishAsync(new PaymentRecorded(
            actorUserId ?? order.UserId, "booking_order", order.Id.ToString(), txType, paidAmount, qrReference, order.CreatedAt), ct);
    }

    internal async Task EnsureCourtsExistAsync(IEnumerable<CourtSelection> selections, CancellationToken ct)
    {
        var courtNumbers = await _bookings.GetCourtNumbersAsync(ct);
        if (selections.Any(s => !courtNumbers.ContainsKey(s.CourtId)))
            throw new DomainException(ErrorCodes.InvalidInput, "Sân không tồn tại.");
    }

    private async Task<MembershipTier> GetTierAsync(Guid userId, DateOnly playDate, CancellationToken ct)
    {
        var user = await _bookings.FindUserAsync(userId, ct) ?? throw new DomainException(ErrorCodes.SessionExpired);
        return user.TierOn(playDate, VietnamTime.Zone);
    }

    private async Task<BookingOrder> BuildOrderAsync(Guid userId, DateOnly playDate, MembershipTier tier,
        IReadOnlyCollection<CourtSelection> selections, IReadOnlyList<ActiveSlot> activeSlots,
        DateTimeOffset? quotedAt, CancellationToken ct)
    {
        var config = await _bookings.GetPricingConfigAsync(ct);
        config.EnsureOpenForCustomers();
        if (quotedAt is { } at) config.EnsureUnchangedSince(at);

        await EnsureCourtsExistAsync(selections, ct);
        return BookingOrder.Create(userId, playDate, tier, selections, activeSlots,
            config, _clock.Now);
    }
}
