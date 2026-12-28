using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Application.Features.Wallet;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;
using SportHub.Domain.Policies.Refund;

namespace SportHub.Application.Features.Uc08CancelBooking;

/// <summary>
/// Use case UC-08: Xem trước tiền hoàn, hủy lẻ hạng mục hoặc hủy cả đơn (FR-007, BR-010, BR-012).
/// Hoàn tiền đi qua <see cref="RefundPolicyFactory"/> và ghi AuditLog qua <see cref="IEventPublisher"/>.
/// </summary>
public class CancelBookingUseCase
{
    private readonly ICancelBookingRepository _repo;
    private readonly IWalletRepository _wallet;
    private readonly IUnitOfWork _uow;
    private readonly IEventPublisher _events;
    private readonly IClock _clock;

    public CancelBookingUseCase(
        ICancelBookingRepository repo,
        IWalletRepository wallet,
        IUnitOfWork uow,
        IEventPublisher events,
        IClock clock)
    {
        _repo = repo;
        _wallet = wallet;
        _uow = uow;
        _events = events;
        _clock = clock;
    }

    /// <summary>Tính trước số tiền hoàn dự kiến trước khi khách bấm xác nhận hủy (FR-007).</summary>
    public async Task<CancelPreviewDto> PreviewCancelAsync(
        Guid userId, Guid orderId, Guid? itemId = null, CancellationToken ct = default)
    {
        var order = await _repo.FindOrderForUpdateAsync(orderId, ct)
            ?? throw new DomainException(ErrorCodes.CheckInCodeNotFound);

        if (order.UserId != userId)
            throw new DomainException(ErrorCodes.Forbidden);

        var now = _clock.Now;
        var policy = RefundPolicyFactory.For(CancelReason.Customer);

        IEnumerable<BookingCourtItem> targets;
        if (itemId.HasValue)
        {
            var single = order.Items.FirstOrDefault(i => i.Id == itemId.Value)
                ?? throw new DomainException(ErrorCodes.InvalidInput, "Không tìm thấy hạng mục sân trong đơn.");
            if (single.ItemStatus != ItemStatus.Confirmed || now >= single.StartTime.AddMinutes(-15))
                throw new DomainException(ErrorCodes.CancelTooLate);
            targets = [single];
        }
        else
        {
            var cancellable = order.Items
                .Where(i => i.ItemStatus == ItemStatus.Confirmed && now < i.StartTime.AddMinutes(-15))
                .ToList();
            if (cancellable.Count == 0)
                throw new DomainException(ErrorCodes.CancelTooLate);
            targets = cancellable;
        }

        var previewItems = targets.Select(item =>
        {
            var refund = policy.CalculateRefund(item, now);
            var retained = Math.Max(0, item.ItemPaidAmount - refund);
            return new CancelItemPreviewDto(item.Id, item.CourtId, item.StartTime, item.ItemPaidAmount, refund, retained);
        }).ToList();

        return new CancelPreviewDto(
            order.Id,
            previewItems.Sum(x => x.PaidAmount),
            previewItems.Sum(x => x.EstimatedRefundAmount),
            previewItems.Sum(x => x.RetainedAmount),
            previewItems);
    }

    /// <summary>Hủy lẻ 01 hạng mục của đơn (giữ nguyên mã nhận sân cho các hạng mục còn lại).</summary>
    public async Task<CancelBookingResultDto> CancelItemAsync(
        Guid userId, Guid orderId, Guid itemId, CancellationToken ct = default)
    {
        var now = _clock.Now;
        var policy = RefundPolicyFactory.For(CancelReason.Customer);

        await _uow.BeginTransactionAsync(ct);
        try
        {
            var order = await _repo.FindOrderForUpdateAsync(orderId, ct)
                ?? throw new DomainException(ErrorCodes.CheckInCodeNotFound);

            if (order.UserId != userId)
                throw new DomainException(ErrorCodes.Forbidden);

            var refund = order.CancelItem(itemId, CancelReason.Customer, policy, now);
            await RecordRefundAndAuditAsync(userId, order.Id, itemId, refund, now, ct);

            await _uow.CommitAsync(ct);

            return new CancelBookingResultDto(
                order.Id,
                [itemId],
                refund,
                order.ActiveRemainingAmount,
                MyBookingsUseCase.ToUpperSnake(order.DerivedStatus),
                order.IsCodeActive);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    /// <summary>Hủy toàn bộ các hạng mục CONFIRMED đủ điều kiện của đơn.</summary>
    public async Task<CancelBookingResultDto> CancelWholeOrderAsync(
        Guid userId, Guid orderId, CancellationToken ct = default)
    {
        var now = _clock.Now;
        var policy = RefundPolicyFactory.For(CancelReason.Customer);

        await _uow.BeginTransactionAsync(ct);
        try
        {
            var order = await _repo.FindOrderForUpdateAsync(orderId, ct)
                ?? throw new DomainException(ErrorCodes.CheckInCodeNotFound);

            if (order.UserId != userId)
                throw new DomainException(ErrorCodes.Forbidden);

            var targetIds = order.Items
                .Where(i => i.ItemStatus == ItemStatus.Confirmed && now < i.StartTime.AddMinutes(-15))
                .Select(i => i.Id)
                .ToList();

            if (targetIds.Count == 0)
                throw new DomainException(ErrorCodes.CancelTooLate);

            var totalRefund = 0;
            foreach (var id in targetIds)
            {
                var refund = order.CancelItem(id, CancelReason.Customer, policy, now);
                totalRefund += refund;
                await RecordRefundAndAuditAsync(userId, order.Id, id, refund, now, ct);
            }

            await _uow.CommitAsync(ct);

            return new CancelBookingResultDto(
                order.Id,
                targetIds,
                totalRefund,
                order.ActiveRemainingAmount,
                MyBookingsUseCase.ToUpperSnake(order.DerivedStatus),
                order.IsCodeActive);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    private async Task RecordRefundAndAuditAsync(
        Guid userId, Guid orderId, Guid itemId, int refund, DateTimeOffset now, CancellationToken ct)
    {
        if (refund > 0)
        {
            await _repo.AddPaymentTransactionAsync(new PaymentTransaction(
                TransactionType.DepositRefund,
                refund,
                now,
                bookingOrderId: orderId,
                bookingCourtItemId: itemId), ct);

            var user = await _wallet.FindUserForUpdateAsync(userId, ct);
            if (user is not null)
            {
                var balanceAfter = user.CreditWallet(refund);
                await _wallet.AddTransactionAsync(new WalletTransaction(
                    userId,
                    WalletTransactionType.RefundCredit,
                    refund,
                    balanceAfter,
                    orderId.ToString(),
                    $"Hoàn tiền hủy sân đơn #{orderId.ToString("N")[..8].ToUpperInvariant()}",
                    now), ct);
            }

            await _events.PublishAsync(new RefundIssued(userId, orderId, itemId, refund, now), ct);
        }

        await _events.PublishAsync(new ItemCancelled(userId, orderId, itemId, CancelReason.Customer, refund, now), ct);
    }
}
