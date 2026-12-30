using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc17AutoComplete;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Truy vấn đơn có hạng mục CHECKED_IN đã hết giờ chơi bằng EF Core.</summary>
public class AutoCompleteRepository : IAutoCompleteRepository
{
    private readonly SportHubDbContext _db;

    public AutoCompleteRepository(SportHubDbContext db) => _db = db;

    public async Task<IReadOnlyList<Guid>> FindOrderIdsWithCompletableItemsAsync(DateTimeOffset now, CancellationToken ct = default)
        => await _db.BookingCourtItems.AsNoTracking()
            .Where(i => i.ItemStatus == ItemStatus.CheckedIn && i.EndTime <= now)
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
