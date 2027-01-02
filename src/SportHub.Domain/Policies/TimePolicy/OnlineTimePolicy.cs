using SportHub.Domain.Common;

namespace SportHub.Domain.Policies.TimePolicy;

/// <summary>Kênh online: chỉ đặt được ô chưa bắt đầu và trong vòng 07 ngày tính cả hôm nay (BR-001).</summary>
public sealed class OnlineTimePolicy : IBookingTimePolicy
{
    /// <summary>Hôm nay cộng thêm 6 ngày là đủ 07 ngày tính cả hôm nay.</summary>
    public const int OnlineMaxAdvanceDays = 6;

    public int? MaxAdvanceDays => OnlineMaxAdvanceDays;

    public bool IsBookable(DateOnly playDate, int slotHour, DateTimeOffset now)
        => VietnamTime.SlotStart(playDate, slotHour) > now;
}
