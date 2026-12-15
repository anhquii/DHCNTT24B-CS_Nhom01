using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Refund;

/// <summary>Chính sách hoàn tiền khi Chủ sân hủy (BR-010, D-02): luôn hoàn 100% số đã trả, kể cả sau Check-in.</summary>
public sealed class OwnerCancelRefundPolicy : IRefundPolicy
{
    public int CalculateRefund(BookingCourtItem item, DateTimeOffset now)
        => Math.Max(0, item.ItemPaidAmount);
}
