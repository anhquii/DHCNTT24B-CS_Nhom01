namespace SportHub.Application.Features.Uc15OwnerRevenue;

public interface IOwnerRevenueReadRepository
{
    Task<RevenueSnapshot> GetSnapshotAsync(
        DateOnly fromDate,
        DateOnly toDate,
        DateTimeOffset fromUtc,
        DateTimeOffset toUtcExclusive,
        CancellationToken ct = default);
}
