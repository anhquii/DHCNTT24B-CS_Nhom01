using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc03Schedule;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Cài đặt đọc lưới lịch sân và bảng giá cho UC-03 bằng EF Core (<c>AsNoTracking</c>).</summary>
public class ScheduleReadRepository : IScheduleReadRepository
{
    private readonly SportHubDbContext _db;

    public ScheduleReadRepository(SportHubDbContext db) => _db = db;

    public async Task<IReadOnlyList<Court>> ListCourtsAsync(CancellationToken ct = default)
        => await _db.Courts.AsNoTracking().OrderBy(c => c.CourtNumber).ToListAsync(ct);

    public Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default)
        => _db.SystemPricingConfigs.AsNoTracking().OrderBy(c => c.Id).FirstAsync(ct);

    public async Task<IReadOnlySet<(int CourtId, short SlotHour)>> GetActiveSlotKeysAsync(
        DateOnly playDate, CancellationToken ct = default)
    {
        var list = await _db.BookingSlots
            .AsNoTracking()
            .Where(s => s.PlayDate == playDate && s.IsActiveSlot)
            .Select(s => new { s.CourtId, s.SlotHour })
            .ToListAsync(ct);

        return list.Select(x => (x.CourtId, x.SlotHour)).ToHashSet();
    }

    public Task<User?> FindUserProfileAsync(Guid userId, CancellationToken ct = default)
        => _db.UserProfiles.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
}
