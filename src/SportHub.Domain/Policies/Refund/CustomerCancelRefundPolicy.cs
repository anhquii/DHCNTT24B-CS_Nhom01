using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Refund;

/// <summary>
/// Chính sách hoàn tiền khi Khách hàng hủy (BR-010):
/// còn từ 08 giờ trở lên hoàn 100% số đã trả; dưới 08 giờ hoàn 0đ.
/// </summary>
public sealed class CustomerCancelRefundPolicy : IRefundPolicy
{
    public static readonly TimeSpan FullRefundThreshold = TimeSpan.FromHours(8);

    public int CalculateRefund(BookingCourtItem item, DateTimeOffset now)
    {
        if (item.ItemPaidAmount <= 0) return 0;

        if (item.StartTime - now >= FullRefundThreshold)
            return item.ItemPaidAmount;

        return 0;
    }
}
