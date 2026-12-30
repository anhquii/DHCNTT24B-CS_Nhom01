using SportHub.Application.Abstractions;
using SportHub.Domain.Enums;
using SportHub.Domain.Events;
using SportHub.Domain.Policies.Refund;

namespace SportHub.Application.Features.Uc16AutoCancelNoShow;

/// <summary>UC-16 Tự hủy hạng mục quá hạn Check-in 15 phút (FR-012a, BR-009, BR-010).</summary>
public class AutoCancelNoShowUseCase
{
    private readonly IAutoCancelNoShowRepository _orders;
    private readonly IUnitOfWork _uow;
    private readonly IEventPublisher _events;
    private readonly IClock _clock;

    public AutoCancelNoShowUseCase(IAutoCancelNoShowRepository orders, IUnitOfWork uow,
        IEventPublisher events, IClock clock)
    {
        _orders = orders;
        _uow = uow;
        _events = events;
        _clock = clock;
    }

    /// <summary>Quét và chuyển mọi hạng mục quá hạn sang NO_SHOW_CANCELLED, không hoàn tiền.</summary>
    /// <returns>Số hạng mục đã tự hủy.</returns>
    public async Task<int> RunAsync(CancellationToken ct = default)
    {
        var orderIds = await _orders.FindOrderIdsWithOverdueItemsAsync(_clock.Now.AddMinutes(-15), ct);
        if (orderIds.Count == 0) return 0;

        var policy = RefundPolicyFactory.For(CancelReason.NoShow);
        var cancelled = 0;

        foreach (var orderId in orderIds)
        {
            await _uow.BeginTransactionAsync(ct);
            try
            {
                var order = await _orders.FindOrderForUpdateAsync(orderId, ct);
                if (order is null)
                {
                    await _uow.RollbackAsync(CancellationToken.None);
                    continue;
                }

                var now = _clock.Now;
                var overdue = order.Items
                    .Where(i => i.ItemStatus == ItemStatus.Confirmed && now > i.StartTime.AddMinutes(15))
                    .ToList();

                if (overdue.Count == 0)
                {
                    await _uow.RollbackAsync(CancellationToken.None);
                    continue;
                }

                foreach (var item in overdue)
                {
                    var refund = order.CancelItem(item.Id, CancelReason.NoShow, policy, now);
                    await _events.PublishAsync(new ItemCancelled(null, order.Id, item.Id, CancelReason.NoShow, refund, now), ct);
                    cancelled++;
                }

                await _uow.CommitAsync(ct);
            }
            catch
            {
                await _uow.RollbackAsync(CancellationToken.None);
                throw;
            }
        }

        return cancelled;
    }
}
