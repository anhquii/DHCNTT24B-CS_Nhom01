using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Pricing;

/// <summary>Đơn giá Gói Pro.</summary>
public sealed class ProTierPricing : IPricingPolicy
{
    public int UnitPrice(int slotHour, SystemPricingConfig config)
        => PeakHours.Contains(slotHour, config) ? config.PeakPricePro : config.NormalPricePro;
}
