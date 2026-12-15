using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Refund;

/// <summary>Chính sách hoàn tiền khi quá hạn Check-in 15 phút (BR-010): giữ lại 20% thành tiền, hoàn phần dư (80% nếu đã trả 100%).</summary>
public sealed class NoShowRefundPolicy : IRefundPolicy
{
    public int CalculateRefund(BookingCourtItem item, DateTimeOffset now)
    {
        if (item.ItemPaidAmount <= 0) return 0;

        var retained = (int)(item.Subtotal * 20L / 100L);
        return Math.Clamp(item.ItemPaidAmount - retained, 0, item.ItemPaidAmount);
    }
}
