using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc16AutoCancelNoShow;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Truy vấn đơn có hạng mục quá hạn Check-in bằng EF Core.</summary>
public class AutoCancelNoShowRepository : IAutoCancelNoShowRepository
{
    private readonly SportHubDbContext _db;

    public AutoCancelNoShowRepository(SportHubDbContext db) => _db = db;

    public async Task<IReadOnlyList<Guid>> FindOrderIdsWithOverdueItemsAsync(DateTimeOffset cutoff, CancellationToken ct = default)
        => await _db.BookingCourtItems.AsNoTracking()
            .Where(i => i.ItemStatus == ItemStatus.Confirmed && i.StartTime < cutoff)
            .Select(i => i.BookingOrderId)
            .Distinct()
            .ToListAsync(ct);

    public async Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default)
    {
        await _db.Database.ExecuteSqlAsync($"SELECT 1 FROM booking_order WHERE id = {orderId} FOR UPDATE", ct);
        return await _db.BookingOrders.Include(o => o.Items).ThenInclude(i => i.Slots)
            .SingleOrDefaultAsync(o => o.Id == orderId, ct);
    }
}
