using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;

namespace SportHub.Tests.Unit;

/// <summary>Kiểm BR-005: mua mới và gia hạn cộng dồn Gói Pro trên <see cref="User.ExtendPro"/>.</summary>
public class ProMembershipTests
{
    private static readonly TimeZoneInfo VnZone =
        TimeZoneInfo.CreateCustomTimeZone("SE Asia Standard Time", TimeSpan.FromHours(7), "UTC+7", "UTC+7");

    [Fact]
    public void ExtendPro_FirstPurchase_SetsExpiryToNowPlusDuration()
    {
        var now = new DateTimeOffset(2026, 12, 15, 4, 0, 0, TimeSpan.Zero);
        var user = new User(Guid.NewGuid(), "Nguyễn Văn A", now);

        var (prev, next) = user.ExtendPro(now, 30);

        Assert.Null(prev);
        Assert.Equal(now.AddDays(30), next);
        Assert.Equal(next, user.ProExpiresAt);
        Assert.Equal(MembershipTier.Pro, user.TierOn(new DateOnly(2027, 1, 14), VnZone));
        Assert.Equal(MembershipTier.Free, user.TierOn(new DateOnly(2027, 1, 15), VnZone));
    }

    [Fact]
    public void ExtendPro_RenewWhileActive_StacksFromPreviousExpiry()
    {
        var day1 = new DateTimeOffset(2026, 12, 1, 4, 0, 0, TimeSpan.Zero);
        var day10 = day1.AddDays(9);
        var user = new User(Guid.NewGuid(), "Nguyễn Văn B", day1);

        var (_, firstExpiry) = user.ExtendPro(day1, 30);
        var (prev, secondExpiry) = user.ExtendPro(day10, 30);

        Assert.Equal(firstExpiry, prev);
        Assert.Equal(firstExpiry.AddDays(30), secondExpiry);
        Assert.Equal(secondExpiry, user.ProExpiresAt);
    }

    [Fact]
    public void ExtendPro_RenewAfterExpired_StartsFromNow()
    {
        var day1 = new DateTimeOffset(2026, 10, 1, 4, 0, 0, TimeSpan.Zero);
        var afterExpiry = day1.AddDays(45);
        var user = new User(Guid.NewGuid(), "Nguyễn Văn C", day1);

        var (_, firstExpiry) = user.ExtendPro(day1, 30);
        var (prev, renewed) = user.ExtendPro(afterExpiry, 30);

        Assert.Equal(firstExpiry, prev);
        Assert.Equal(afterExpiry.AddDays(30), renewed);
    }

    [Fact]
    public void VietQrOptions_BuildQuickLink_GeneratesValidUrlWithAmountAndReference()
    {
        var options = new VietQrOptions
        {
            Mode = "VietQr",
            BankId = "MB",
            AccountNo = "0900000000",
            AccountName = "SPORTHUB DEMO",
            Template = "compact2",
        };

        var url = options.BuildQuickLink(199_000, "SPORTHUB-PRO-20261231-ABC123");

        Assert.NotNull(url);
        Assert.StartsWith("https://img.vietqr.io/image/MB-0900000000-compact2.png?", url);
        Assert.Contains("amount=199000", url);
        Assert.Contains("addInfo=SPORTHUB-PRO-20261231-ABC123", url);
        Assert.Contains("accountName=SPORTHUB%20DEMO", url);
    }
}
