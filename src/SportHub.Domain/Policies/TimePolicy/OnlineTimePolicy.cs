using SportHub.Domain.Common;

namespace SportHub.Domain.Policies.TimePolicy;

/// <summary>Kênh online: chỉ đặt được ô chưa bắt đầu.</summary>
public sealed class OnlineTimePolicy : IBookingTimePolicy
{
    public bool IsBookable(DateOnly playDate, int slotHour, DateTimeOffset now)
        => VietnamTime.SlotStart(playDate, slotHour) > now;
}
