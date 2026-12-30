using System.Text.Json;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Application.Features.Uc12CounterSettlement;

/// <summary>UC-12 Thu phần tiền còn lại tại quầy (FR-013).</summary>
public class CounterSettlementUseCase
{
    private readonly ICounterSettlementRepository _orders;
    private readonly IUnitOfWork _uow;
    private readonly IClock _clock;

    public CounterSettlementUseCase(ICounterSettlementRepository orders, IUnitOfWork uow, IClock clock)
    {
        _orders = orders;
        _uow = uow;
        _clock = clock;
    }

    /// <summary>Thu đủ phần còn lại của một sân và lưu chứng từ trong một giao dịch.</summary>
    public async Task<SettlementReceipt> SettleAsync(Guid itemId, CancellationToken ct = default)
    {
        await _uow.BeginTransactionAsync(ct);
        try
        {
            var order = await _orders.FindOrderByItemForUpdateAsync(itemId, ct)
                ?? throw new DomainException(ErrorCodes.InvalidInput, "Hạng mục không tồn tại.");
            var now = _clock.Now;
            var amount = order.SettleItem(itemId, now);
            _orders.Add(new PaymentTransaction(TransactionType.CounterSettlement, amount, now,
                bookingOrderId: order.Id, bookingCourtItemId: itemId));
            // shortcut: chưa ghi AuditLog, gọi IEventPublisher ở đây khi PR UC-07/08 vào main
            await _uow.CommitAsync(ct);

            var status = order.Items.Single(i => i.Id == itemId).ItemStatus;
            return new SettlementReceipt(order.Id, itemId, amount,
                JsonNamingPolicy.SnakeCaseUpper.ConvertName(status.ToString()), order.ActiveRemainingAmount);
        }
        catch
        {
            await _uow.RollbackAsync(CancellationToken.None);
            throw;
        }
    }
}
