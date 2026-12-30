using System.Text.Json;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;

namespace SportHub.Application.Features.Uc11CheckIn;

/// <summary>UC-11 Check-in nhận sân bằng Mã 6 số hoặc nội dung QR (FR-011, BR-008, BR-009).</summary>
public class CheckInUseCase
{
    private const int CodeLength = 6;

    private readonly ICheckInRepository _orders;
    private readonly IQrSigner _qrSigner;
    private readonly IUnitOfWork _uow;
    private readonly IEventPublisher _events;
    private readonly IClock _clock;

    public CheckInUseCase(ICheckInRepository orders, IQrSigner qrSigner, IUnitOfWork uow,
        IEventPublisher events, IClock clock)
    {
        _orders = orders;
        _qrSigner = qrSigner;
        _uow = uow;
        _events = events;
        _clock = clock;
    }

    /// <summary>Xem trước các sân nhận được và tiền còn thu, chưa đổi gì.</summary>
    public async Task<CheckInResult> PreviewAsync(string codeOrQr, CancellationToken ct = default)
    {
        var order = await _orders.FindOrderAsync(await ResolveOrderIdAsync(codeOrQr, ct), ct) ?? throw NotFound();
        return ToResult(order, order.ItemsReadyForCheckIn(_clock.Now));
    }

    /// <summary>Nhận đồng loạt mọi sân đủ điều kiện của đơn.</summary>
    public async Task<CheckInResult> ConfirmAsync(string codeOrQr, CancellationToken ct = default, Guid? actorUserId = null)
    {
        var orderId = await ResolveOrderIdAsync(codeOrQr, ct);
        await _uow.BeginTransactionAsync(ct);
        try
        {
            var order = await _orders.FindOrderForUpdateAsync(orderId, ct) ?? throw NotFound();
            var now = _clock.Now;
            var checkedIn = order.CheckIn(now); // lấy giờ sau khi khóa, chờ lâu quá hạn thì bị từ chối
            foreach (var item in checkedIn)
                await _events.PublishAsync(new ItemCheckedIn(actorUserId, order.Id, item.Id, now), ct);
            await _uow.CommitAsync(ct);
            return ToResult(order, checkedIn);
        }
        catch
        {
            await _uow.RollbackAsync(CancellationToken.None);
            throw;
        }
    }

    private async Task<Guid> ResolveOrderIdAsync(string codeOrQr, CancellationToken ct)
    {
        var input = codeOrQr.Trim();
        if (input.Length == CodeLength && input.All(char.IsAsciiDigit))
            return await _orders.FindOrderIdByCodeAsync(input, ct) ?? throw NotFound();
        // Kiểm chữ ký và hạn trước khi tra đơn, sai kiểu gì cũng báo chung một lỗi (BR-008)
        return _qrSigner.TryVerify(input, _clock.Now, out var orderId) ? orderId : throw NotFound();
    }

    private static DomainException NotFound() => new(ErrorCodes.CheckInCodeNotFound);

    private static CheckInResult ToResult(BookingOrder order, IReadOnlyList<BookingCourtItem> items) => new(
        order.Id, order.CheckInCode, items.Sum(i => i.Remaining),
        items.OrderBy(i => i.CourtId).Select(i => new CheckInItem(i.Id, i.CourtId, i.StartTime, i.EndTime, i.Remaining,
            JsonNamingPolicy.SnakeCaseUpper.ConvertName(i.ItemStatus.ToString()))).ToList());
}
