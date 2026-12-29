namespace SportHub.Domain.Common;

/// <summary>
/// Nơi duy nhất đổi giữa UTC và giờ Việt Nam (UTC+7, không có giờ mùa hè).
/// <c>PlayDate</c> và <c>SlotHour</c> luôn theo giờ Việt Nam, mốc thời gian lưu theo UTC (file 04 mục 4).
/// </summary>
public static class VietnamTime
{
    private static readonly TimeSpan Offset = TimeSpan.FromHours(7);

    /// <summary>Tự khai múi giờ để chạy giống nhau trên Windows và container Linux không có tzdata.</summary>
    public static readonly TimeZoneInfo Zone =
        TimeZoneInfo.CreateCustomTimeZone("SportHub/Vietnam", Offset, "UTC+7", "UTC+7");

    /// <summary>Thời điểm bắt đầu ô giờ, trả về UTC.</summary>
    public static DateTimeOffset SlotStart(DateOnly playDate, int slotHour)
        => new DateTimeOffset(playDate, new TimeOnly(slotHour, 0), Offset).ToUniversalTime();

    /// <summary>Ngày theo lịch Việt Nam của một thời điểm.</summary>
    public static DateOnly DateOf(DateTimeOffset instant)
        => DateOnly.FromDateTime(instant.ToOffset(Offset).DateTime);

    /// <summary>Giờ (0–23) theo giờ Việt Nam của một thời điểm.</summary>
    public static int HourOf(DateTimeOffset instant) => instant.ToOffset(Offset).Hour;
}
