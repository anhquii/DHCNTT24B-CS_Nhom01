using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc14OwnerConfig;

public interface IOwnerConfigRepository
{
    Task<IReadOnlyList<Court>> GetCourtsAsync(CancellationToken ct = default);
    Task<Court?> FindCourtByIdAsync(int id, CancellationToken ct = default);
    Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default);
}
