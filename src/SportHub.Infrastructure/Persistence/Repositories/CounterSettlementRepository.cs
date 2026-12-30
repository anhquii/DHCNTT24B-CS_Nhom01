using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc12CounterSettlement;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Đọc và ghi khi thu tiền tại quầy bằng EF Core.</summary>
public class CounterSettlementRepository : ICounterSettlementRepository
{
    private readonly SportHubDbContext _db;

    public CounterSettlementRepository(SportHubDbContext db) => _db = db;

    public async Task<BookingOrder?> FindOrderByItemForUpdateAsync(Guid itemId, CancellationToken ct = default)
    {
        await _db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM booking_order WHERE id = (SELECT booking_order_id FROM booking_court_item WHERE id = {itemId}) FOR UPDATE", ct);
        return await _db.BookingOrders.Include(o => o.Items).ThenInclude(i => i.Slots)
            .SingleOrDefaultAsync(o => o.Items.Any(i => i.Id == itemId), ct);
    }

    public void Add(PaymentTransaction payment) => _db.PaymentTransactions.Add(payment);
}
