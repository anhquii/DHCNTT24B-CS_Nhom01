using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

/// <summary>Luật tạo đơn tại quầy: FR-010, BR-001, D-01.</summary>
public class WalkInOrderTests
{
    private static readonly DateOnly PlayDate = new(2027, 1, 10);

    private static readonly SystemPricingConfig Config = new(
        1, 8, 22, 17, 21, 80_000, 120_000, 50_000, 80_000, 199_000, 30, DateTimeOffset.UnixEpoch);

    [Theory]
    [InlineData(14, 44, 59, false)]
    [InlineData(14, 45, 0, true)] // đúng 15 phút trước giờ chơi
    [InlineData(15, 0, 0, true)]
    [InlineData(15, 59, 59, true)] // đang diễn ra, quá 15 phút vẫn nhận vì khách đang ở quầy
    public void CreateWalkIn_StatusDependsOnCheckInWindow(int hour, int minute, int second, bool checkedIn)
    {
        var now = At(hour, minute, second);

        var item = Assert.Single(Create(now, Court(1, 15)).Items);

        Assert.Equal(checkedIn ? ItemStatus.CheckedIn : ItemStatus.Confirmed, item.ItemStatus);
        Assert.Equal(checkedIn ? now : null, item.CheckedInAt);
        Assert.Equal(80_000, item.Subtotal); // tính đủ 01 giờ
    }

    [Fact]
    public void CreateWalkIn_CourtsAtDifferentTimes_OnlyCheckInTheOneThatIsOpen()
    {
        var order = Create(At(15, 20, 0), Court(1, 15), Court(2, 18));

        Assert.Equal([ItemStatus.CheckedIn, ItemStatus.Confirmed], order.Items.Select(i => i.ItemStatus));
        Assert.Null(order.UserId);
        Assert.Equal(BookingChannel.WalkIn, order.BookingChannel);
    }

    [Fact]
    public void CreateWalkIn_SlotJustEnded_Rejected() => AssertRejected(ErrorCodes.SlotInPast, At(16, 0, 0), Court(1, 15));

    [Fact]
    public void CreateWalkIn_HoleInCourt_RejectedAsNotContiguousInsteadOfFreeTierGap()
        => AssertRejected(ErrorCodes.SlotsNotContiguous, At(8, 0, 0), Court(1, 15, 17));

    [Fact]
    public void CreateWalkIn_OutsideOpeningHours_Rejected()
        => AssertRejected(ErrorCodes.InvalidInput, At(8, 0, 0), Court(1, 22));

    [Fact]
    public void CreateWalkIn_PlayDateMoreThanSevenDaysAhead_Allowed()
    {
        var order = BookingOrder.CreateWalkIn(
            "Khách đoàn", null, PlayDate.AddDays(30), MembershipTier.Free, [Court(1, 18)], Config, At(8, 0, 0));

        Assert.Single(order.Items);
    }

    private static void AssertRejected(string code, DateTimeOffset now, CourtSelection selection)
        => Assert.Equal(code, Assert.Throws<DomainException>(() => Create(now, selection)).Code);

    private static BookingOrder Create(DateTimeOffset now, params CourtSelection[] selections)
        => BookingOrder.CreateWalkIn("Khách", null, PlayDate, MembershipTier.Free, selections, Config, now);

    private static CourtSelection Court(int courtId, params int[] hours) => new(courtId, hours);

    private static DateTimeOffset At(int hour, int minute, int second)
        => VietnamTime.SlotStart(PlayDate, hour).AddMinutes(minute).AddSeconds(second);
}
