using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Pricing;

/// <summary>Strategy tính đơn giá một ô 01 giờ theo gói (BR-004). Chọn bằng <see cref="PricingPolicyFactory"/>.</summary>
public interface IPricingPolicy
{
    /// <param name="slotHour">Giờ bắt đầu ô theo giờ Việt Nam (17 = 17:00).</param>
    /// <param name="config">Cấu hình giá hiện hành; không gán cứng đơn giá trong code (BRQ-003).</param>
    /// <returns>Đơn giá, VNĐ nguyên.</returns>
    int UnitPrice(int slotHour, SystemPricingConfig config);
}
