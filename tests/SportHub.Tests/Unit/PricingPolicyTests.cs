using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Policies.Pricing;

namespace SportHub.Tests.Unit;

/// <summary>Đơn giá từng giờ theo gói và giờ cao điểm (BR-004).</summary>
public class PricingPolicyTests
{
    // Giá mặc định ở file 01 mục 4: cao điểm 17:00–21:00
    private static readonly SystemPricingConfig DefaultConfig = CreateConfig(peakStartHour: 17, peakEndHour: 21);

    private static SystemPricingConfig CreateConfig(int peakStartHour, int peakEndHour) => new(
        id: 1, openHour: 8, closeHour: 22, peakStartHour, peakEndHour,
        normalPriceFree: 80_000, peakPriceFree: 120_000,
        normalPricePro: 50_000, peakPricePro: 80_000,
        proPlanPrice: 199_000, proDurationDays: 30,
        updatedAt: DateTimeOffset.UnixEpoch);

    [Theory]
    [InlineData(MembershipTier.Free, 8, 80_000)]
    [InlineData(MembershipTier.Free, 16, 80_000)]
    [InlineData(MembershipTier.Free, 17, 120_000)] // ô đầu tiên của giờ cao điểm
    [InlineData(MembershipTier.Free, 20, 120_000)] // ô cuối cùng của giờ cao điểm
    [InlineData(MembershipTier.Free, 21, 80_000)]  // ô 21:00 đã hết cao điểm
    [InlineData(MembershipTier.Pro, 16, 50_000)]
    [InlineData(MembershipTier.Pro, 17, 80_000)]
    [InlineData(MembershipTier.Pro, 20, 80_000)]
    [InlineData(MembershipTier.Pro, 21, 50_000)]
    public void UnitPrice_AroundPeakBoundaries_UsesTierAndPeakPrice(MembershipTier tier, int slotHour, int expected)
    {
        Assert.Equal(expected, PricingPolicyFactory.For(tier).UnitPrice(slotHour, DefaultConfig));
    }

    [Fact]
    public void UnitPrice_OwnerChangesPeakHours_FollowsConfig()
    {
        var config = CreateConfig(peakStartHour: 18, peakEndHour: 20);
        var policy = PricingPolicyFactory.For(MembershipTier.Free);

        Assert.Equal(80_000, policy.UnitPrice(17, config));
        Assert.Equal(120_000, policy.UnitPrice(18, config));
        Assert.Equal(80_000, policy.UnitPrice(20, config));
    }

    [Theory]
    [InlineData(MembershipTier.Free, new[] { 18, 19 }, 240_000)] // kịch bản A: 18:00–20:00
    [InlineData(MembershipTier.Pro, new[] { 16, 17 }, 130_000)]  // kịch bản B: giao thoa giờ thường và cao điểm
    public void UnitPrice_ScenarioHours_SumsToCourtSubtotal(MembershipTier tier, int[] slotHours, int expected)
    {
        var policy = PricingPolicyFactory.For(tier);

        Assert.Equal(expected, slotHours.Sum(h => policy.UnitPrice(h, DefaultConfig)));
    }

    [Fact]
    public void For_UnknownTier_Throws()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => PricingPolicyFactory.For((MembershipTier)99));
    }
}
