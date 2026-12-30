using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc15OwnerRevenue;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Truy vấn đọc tối ưu (AsNoTracking + projection phẳng) cho báo cáo doanh thu UC-15.</summary>
public class OwnerRevenueReadRepository : IOwnerRevenueReadRepository
{
    private readonly SportHubDbContext _db;

    public OwnerRevenueReadRepository(SportHubDbContext db) => _db = db;

    public async Task<RevenueSnapshot> GetSnapshotAsync(
        DateOnly fromDate,
        DateOnly toDate,
        DateTimeOffset fromUtc,
        DateTimeOffset toUtcExclusive,
        CancellationToken ct = default)
    {
        var courts = await _db.Courts
            .AsNoTracking()
            .OrderBy(c => c.CourtNumber)
            .Select(c => new RevenueCourtInfo(c.Id, c.Name))
            .ToListAsync(ct);

        var operatingHours = await _db.SystemPricingConfigs
            .AsNoTracking()
            .Where(c => c.Id == 1)
            .Select(c => c.CloseHour - c.OpenHour)
            .FirstOrDefaultAsync(ct);

        var items = await (
            from order in _db.BookingOrders.AsNoTracking()
            where order.PlayDate >= fromDate && order.PlayDate <= toDate
            join item in _db.BookingCourtItems.AsNoTracking() on order.Id equals item.BookingOrderId
            select new RevenueItemRow(
                order.Id,
                order.PlayDate,
                item.CourtId,
                item.ItemStatus,
                item.ItemPaidAmount,
                item.RefundedAmount,
                _db.BookingSlots.Count(s => s.BookingCourtItemId == item.Id)))
            .ToListAsync(ct);

        var memberships = await _db.MembershipOrders
            .AsNoTracking()
            .Where(m => m.CreatedAt >= fromUtc && m.CreatedAt < toUtcExclusive)
            .Select(m => new RevenueMembershipRow(m.AmountPaid, m.CreatedAt))
            .ToListAsync(ct);

        return new RevenueSnapshot(courts, operatingHours, items, memberships);
    }
}
