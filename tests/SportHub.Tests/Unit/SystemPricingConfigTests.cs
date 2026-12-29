using SportHub.Domain.Entities;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

/// <summary>Luật bảo trì (BR-016). Giờ mở cửa 08:00–22:00 theo giờ Việt Nam.</summary>
public class SystemPricingConfigTests
{
    private static readonly DateTimeOffset UpdatedAt = new(2026, 12, 7, 0, 0, 0, TimeSpan.Zero);

    private readonly SystemPricingConfig _config = new(
        1, 8, 22, 17, 21, 80_000, 120_000, 50_000, 80_000, 199_000, 30, UpdatedAt);

    private static DateTimeOffset At(int hour, int minute)
        => new DateTimeOffset(2027, 1, 10, hour, minute, 0, TimeSpan.FromHours(7)).ToUniversalTime();

    [Theory]
    [InlineData(7, 59)]
    [InlineData(22, 0)]
    [InlineData(0, 0)]
    public void StartMaintenance_OutsideOpeningHours_BlocksCustomers(int hour, int minute)
    {
        _config.StartMaintenance(At(hour, minute));

        Assert.True(_config.IsUnderMaintenance);
        AssertCode(ErrorCodes.UnderMaintenance, _config.EnsureOpenForCustomers);
        _config.EnsureUnderMaintenance();
    }

    [Theory]
    [InlineData(8, 0)]
    [InlineData(21, 59)]
    public void StartMaintenance_DuringOpeningHours_IsRejected(int hour, int minute)
    {
        AssertCode(ErrorCodes.MaintenanceRequired, () => _config.StartMaintenance(At(hour, minute)));
        Assert.False(_config.IsUnderMaintenance);
    }

    [Fact]
    public void EndMaintenance_AfterStart_ReopensAndLocksConfigAgain()
    {
        _config.StartMaintenance(At(23, 0));

        _config.EndMaintenance();

        _config.EnsureOpenForCustomers();
        AssertCode(ErrorCodes.MaintenanceRequired, _config.EnsureUnderMaintenance);
    }

    [Fact]
    public void EnsureUnchangedSince_QuoteOlderThanLastUpdate_IsRejected()
    {
        _config.EnsureUnchangedSince(UpdatedAt);
        AssertCode(ErrorCodes.QrOutdated, () => _config.EnsureUnchangedSince(UpdatedAt.AddMilliseconds(-1)));
    }

    private static void AssertCode(string code, Action action)
        => Assert.Equal(code, Assert.Throws<DomainException>(action).Code);
}
