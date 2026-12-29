using SportHub.Domain.Common;

namespace SportHub.Domain.Policies.TimePolicy;

/// <summary>Kênh quầy: đặt được thêm ô đang diễn ra, vẫn tính đủ 01 giờ (D-01).</summary>
public sealed class CounterTimePolicy : IBookingTimePolicy
{
    public bool IsBookable(DateOnly playDate, int slotHour, DateTimeOffset now)
        => VietnamTime.SlotStart(playDate, slotHour).AddHours(1) > now;
}
