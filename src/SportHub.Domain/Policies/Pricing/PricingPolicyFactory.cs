using SportHub.Domain.Enums;

namespace SportHub.Domain.Policies.Pricing;

/// <summary>Factory chọn <see cref="IPricingPolicy"/> theo gói; nơi duy nhất có <c>switch</c> này (file 04 mục 3).</summary>
public static class PricingPolicyFactory
{
    private static readonly IPricingPolicy Free = new FreeTierPricing();
    private static readonly IPricingPolicy Pro = new ProTierPricing();

    /// <param name="tier">Gói tại ngày chơi, lấy từ <c>User.TierOn</c> (BR-005).</param>
    public static IPricingPolicy For(MembershipTier tier) => tier switch
    {
        MembershipTier.Free => Free,
        MembershipTier.Pro => Pro,
        _ => throw new ArgumentOutOfRangeException(nameof(tier), tier, "Gói không hợp lệ."),
    };
}
