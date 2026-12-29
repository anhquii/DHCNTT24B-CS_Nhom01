using SportHub.Domain.Common;
using SportHub.Domain.Policies.TimePolicy;

namespace SportHub.Tests.Unit;

/// <summary>Ô giờ còn đặt được không theo kênh online và quầy (BR-001, D-01).</summary>
public class BookingTimePolicyTests
{
    private static readonly DateOnly PlayDate = new(2026, 12, 30);

    // Ô 15:00–16:00 giờ Việt Nam bắt đầu lúc 08:00 UTC
    private static readonly DateTimeOffset SlotStart = new(2026, 12, 30, 8, 0, 0, TimeSpan.Zero);
    private const int SlotHour = 15;

    [Theory]
    [InlineData(-1, true, true)]      // còn 01 giây mới bắt đầu
    [InlineData(0, false, true)]      // đúng giờ bắt đầu: online chặn, quầy vẫn nhận
    [InlineData(1_800, false, true)]  // đang diễn ra
    [InlineData(3_599, false, true)]  // giây cuối của ô
    [InlineData(3_600, false, false)] // đúng giờ kết thúc
    public void IsBookable_AroundSlotTime_DependsOnChannel(int secondsFromStart, bool online, bool counter)
    {
        var now = SlotStart.AddSeconds(secondsFromStart);

        Assert.Equal(online, new OnlineTimePolicy().IsBookable(PlayDate, SlotHour, now));
        Assert.Equal(counter, new CounterTimePolicy().IsBookable(PlayDate, SlotHour, now));
    }

    [Theory]
    [InlineData(-1, false)] // hôm qua
    [InlineData(1, true)]   // ngày mai
    public void IsBookable_OtherDays_SameForBothChannels(int dayOffset, bool expected)
    {
        var playDate = PlayDate.AddDays(dayOffset);

        Assert.Equal(expected, new OnlineTimePolicy().IsBookable(playDate, SlotHour, SlotStart));
        Assert.Equal(expected, new CounterTimePolicy().IsBookable(playDate, SlotHour, SlotStart));
    }

    [Fact]
    public void IsBookable_AfterVietnamMidnightWhileUtcIsPreviousDay_UsesVietnamDate()
    {
        // 00:30 ngày 30/12 ở Việt Nam, trong khi UTC vẫn là ngày 29/12
        var now = new DateTimeOffset(2026, 12, 29, 17, 30, 0, TimeSpan.Zero);
        var policy = new OnlineTimePolicy();

        Assert.False(policy.IsBookable(new DateOnly(2026, 12, 29), 21, now));
        Assert.True(policy.IsBookable(new DateOnly(2026, 12, 30), 8, now));
    }

    [Fact]
    public void SlotStart_VietnamHour_ReturnsUtcInstant()
    {
        var start = VietnamTime.SlotStart(PlayDate, SlotHour);

        Assert.Equal(SlotStart, start);
        Assert.Equal(TimeSpan.Zero, start.Offset); // timestamptz của Npgsql chỉ nhận offset 0
    }

    [Theory]
    [InlineData(16, 59, 29)] // 23:59 ở Việt Nam
    [InlineData(17, 0, 30)]  // 00:00 ngày hôm sau ở Việt Nam
    public void DateOf_AroundVietnamMidnight_ReturnsVietnamDate(int utcHour, int utcMinute, int expectedDay)
    {
        var instant = new DateTimeOffset(2026, 12, 29, utcHour, utcMinute, 0, TimeSpan.Zero);

        Assert.Equal(new DateOnly(2026, 12, expectedDay), VietnamTime.DateOf(instant));
    }
}
