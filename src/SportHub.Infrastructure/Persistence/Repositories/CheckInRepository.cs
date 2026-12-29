using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc11CheckIn;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Đọc đơn để nhận sân bằng EF Core.</summary>
public class CheckInRepository : ICheckInRepository
{
    private readonly SportHubDbContext _db;

    public CheckInRepository(SportHubDbContext db) => _db = db;

    public Task<Guid?> FindOrderIdByCodeAsync(string checkInCode, CancellationToken ct = default)
        => _db.BookingOrders.Where(o => o.CheckInCode == checkInCode && o.IsCodeActive)
            .Select(o => (Guid?)o.Id).SingleOrDefaultAsync(ct);

    public Task<BookingOrder?> FindOrderAsync(Guid orderId, CancellationToken ct = default)
        => ActiveOrders().AsNoTracking().SingleOrDefaultAsync(o => o.Id == orderId, ct);

    public async Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default)
    {
        await _db.Database.ExecuteSqlAsync($"SELECT 1 FROM booking_order WHERE id = {orderId} FOR UPDATE", ct);
        return await ActiveOrders().SingleOrDefaultAsync(o => o.Id == orderId, ct);
    }

    private IQueryable<BookingOrder> ActiveOrders()
        => _db.BookingOrders.Include(o => o.Items).ThenInclude(i => i.Slots).Where(o => o.IsCodeActive);
}
