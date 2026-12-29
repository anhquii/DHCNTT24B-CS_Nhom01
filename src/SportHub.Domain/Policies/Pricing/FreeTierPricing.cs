using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Pricing;

/// <summary>Đơn giá Gói Thường.</summary>
public sealed class FreeTierPricing : IPricingPolicy
{
    public int UnitPrice(int slotHour, SystemPricingConfig config)
        => PeakHours.Contains(slotHour, config) ? config.PeakPriceFree : config.NormalPriceFree;
}
