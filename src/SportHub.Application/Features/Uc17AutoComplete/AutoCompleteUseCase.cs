using SportHub.Application.Abstractions;

namespace SportHub.Application.Features.Uc17AutoComplete;

/// <summary>UC-17 Tự đóng ca hoàn tất khi đã nhận sân, thu đủ và hết giờ chơi (FR-012b, BR-012).</summary>
public class AutoCompleteUseCase
{
    private readonly IAutoCompleteRepository _orders;
    private readonly IUnitOfWork _uow;
    private readonly IClock _clock;

    public AutoCompleteUseCase(IAutoCompleteRepository orders, IUnitOfWork uow, IClock clock)
    {
        _orders = orders;
        _uow = uow;
        _clock = clock;
    }

    /// <summary>Quét và chuyển mọi hạng mục đủ điều kiện sang COMPLETED.</summary>
    /// <returns>Số hạng mục vừa đóng ca.</returns>
    public async Task<int> RunAsync(CancellationToken ct = default)
    {
        var orderIds = await _orders.FindOrderIdsWithCompletableItemsAsync(_clock.Now, ct);
        if (orderIds.Count == 0) return 0;

        var completed = 0;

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

                var count = order.CompleteEligibleItems(_clock.Now);
                if (count == 0)
                {
                    await _uow.RollbackAsync(CancellationToken.None);
                    continue;
                }

                await _uow.CommitAsync(ct);
                completed += count;
            }
            catch
            {
                await _uow.RollbackAsync(CancellationToken.None);
                throw;
            }
        }

        return completed;
    }
}
