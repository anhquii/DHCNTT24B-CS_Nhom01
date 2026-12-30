using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc13OwnerCancel;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Đọc và ghi khi Chủ sân hủy hạng mục sân bằng EF Core.</summary>
public class OwnerCancelRepository : IOwnerCancelRepository
{
    private readonly SportHubDbContext _db;

    public OwnerCancelRepository(SportHubDbContext db) => _db = db;

    public async Task<BookingOrder?> FindOrderByItemForUpdateAsync(Guid itemId, CancellationToken ct = default)
    {
        await _db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM booking_order WHERE id = (SELECT booking_order_id FROM booking_court_item WHERE id = {itemId}) FOR UPDATE", ct);
        return await _db.BookingOrders.Include(o => o.Items).ThenInclude(i => i.Slots)
            .SingleOrDefaultAsync(o => o.Items.Any(i => i.Id == itemId), ct);
    }

    public void Add(PaymentTransaction payment) => _db.PaymentTransactions.Add(payment);
}
