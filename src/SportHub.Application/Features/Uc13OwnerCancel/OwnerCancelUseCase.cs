using System.Text.Json;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;
using SportHub.Domain.Policies.Refund;

namespace SportHub.Application.Features.Uc13OwnerCancel;

/// <summary>UC-13 Chủ sân hủy lịch đặt (FR-007, BR-010, D-02); dùng chính sách hoàn tiền của UC-08.</summary>
public class OwnerCancelUseCase
{
    private readonly IOwnerCancelRepository _orders;
    private readonly IUnitOfWork _uow;
    private readonly IEventPublisher _events;
    private readonly IClock _clock;

    public OwnerCancelUseCase(IOwnerCancelRepository orders, IUnitOfWork uow, IEventPublisher events, IClock clock)
    {
        _orders = orders;
        _uow = uow;
        _events = events;
        _clock = clock;
    }

    /// <summary>Hủy một hạng mục còn hiệu lực trước giờ bắt đầu (Now &lt; StartTime), hoàn 100% số đã trả, giải phóng ô và ghi AuditLog.</summary>
    public async Task<OwnerCancelReceipt> CancelAsync(Guid itemId, Guid? actorUserId = null, CancellationToken ct = default)
    {
        await _uow.BeginTransactionAsync(ct);
        try
        {
            var order = await _orders.FindOrderByItemForUpdateAsync(itemId, ct)
                ?? throw new DomainException(ErrorCodes.InvalidInput, "Hạng mục không tồn tại.");

            var now = _clock.Now;
            var policy = RefundPolicyFactory.For(CancelReason.Owner);
            var refund = order.CancelItem(itemId, CancelReason.Owner, policy, now);

            if (refund > 0)
            {
                _orders.Add(new PaymentTransaction(TransactionType.DepositRefund, refund, now,
                    bookingOrderId: order.Id, bookingCourtItemId: itemId));
                await _events.PublishAsync(new RefundIssued(actorUserId, order.Id, itemId, refund, now), ct);
            }

            await _events.PublishAsync(new ItemCancelled(actorUserId, order.Id, itemId, CancelReason.Owner, refund, now), ct);
            await _uow.CommitAsync(ct);

            return new OwnerCancelReceipt(
                order.Id,
                itemId,
                refund,
                order.ActiveRemainingAmount,
                JsonNamingPolicy.SnakeCaseUpper.ConvertName(order.DerivedStatus.ToString()),
                order.IsCodeActive);
        }
        catch
        {
            await _uow.RollbackAsync(CancellationToken.None);
            throw;
        }
    }
}
