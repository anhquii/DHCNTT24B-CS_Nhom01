using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Pricing;

/// <summary>Luật giờ cao điểm dùng chung cho mọi gói.</summary>
public static class PeakHours
{
    /// <summary>Cao điểm từ <c>PeakStartHour</c> đến trước <c>PeakEndHour</c>: 17–21 gồm các ô 17, 18, 19, 20.</summary>
    public static bool Contains(int slotHour, SystemPricingConfig config)
        => slotHour >= config.PeakStartHour && slotHour < config.PeakEndHour;
}
