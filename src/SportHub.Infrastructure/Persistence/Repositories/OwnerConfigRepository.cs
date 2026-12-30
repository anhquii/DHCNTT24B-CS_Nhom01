using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc14OwnerConfig;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

public class OwnerConfigRepository : IOwnerConfigRepository
{
    private readonly SportHubDbContext _db;

    public OwnerConfigRepository(SportHubDbContext db) => _db = db;

    public async Task<IReadOnlyList<Court>> GetCourtsAsync(CancellationToken ct = default)
        => await _db.Courts.AsNoTracking().OrderBy(c => c.CourtNumber).ToListAsync(ct);

    public Task<Court?> FindCourtByIdAsync(int id, CancellationToken ct = default)
        => _db.Courts.FirstOrDefaultAsync(c => c.Id == id, ct);

    public Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default)
        => _db.SystemPricingConfigs.FirstAsync(c => c.Id == 1, ct);
}
