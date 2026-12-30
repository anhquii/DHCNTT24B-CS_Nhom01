using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Refund;

/// <summary>Chính sách hoàn tiền khi quá hạn Check-in 15 phút (BR-010): không hoàn tiền (0đ).</summary>
public sealed class NoShowRefundPolicy : IRefundPolicy
{
    public int CalculateRefund(BookingCourtItem item, DateTimeOffset now) => 0;
}
