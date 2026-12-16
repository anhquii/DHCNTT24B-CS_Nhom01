using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc03Schedule;

/// <summary>Cổng đọc dữ liệu cho UC-03 (tách riêng khỏi repository ghi theo ISP).</summary>
public interface IScheduleReadRepository
{
    Task<IReadOnlyList<Court>> ListCourtsAsync(CancellationToken ct = default);
    Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default);
    Task<IReadOnlySet<(int CourtId, short SlotHour)>> GetActiveSlotKeysAsync(DateOnly playDate, CancellationToken ct = default);
    Task<User?> FindUserProfileAsync(Guid userId, CancellationToken ct = default);
}
