using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc09OwnerSchedule;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Đọc lịch điều phối bằng EF Core.</summary>
public class OwnerScheduleRepository : IOwnerScheduleRepository
{
    private readonly SportHubDbContext _db;

    public OwnerScheduleRepository(SportHubDbContext db) => _db = db;

    public async Task<IReadOnlyList<Court>> ListCourtsAsync(CancellationToken ct = default)
        => await _db.Courts.AsNoTracking().OrderBy(c => c.CourtNumber).ToListAsync(ct);

    public async Task<IReadOnlyList<OrderWithCustomer>> ListOrdersOnCourtAsync(DateOnly playDate, CancellationToken ct = default)
    {
        var orders = await _db.BookingOrders.AsNoTracking()
            .Include(o => o.Items).ThenInclude(i => i.Slots)
            .Where(o => o.PlayDate == playDate && o.Items.Any(i => i.Slots.Any(s => s.IsActiveSlot)))
            .ToListAsync(ct);
        var userIds = orders.Select(o => o.UserId).OfType<Guid>().ToHashSet();
        var names = await _db.UserProfiles.Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        return orders.Select(o => new OrderWithCustomer(o, o.WalkInName ?? names.GetValueOrDefault(o.UserId ?? Guid.Empty))).ToList();
    }
}
