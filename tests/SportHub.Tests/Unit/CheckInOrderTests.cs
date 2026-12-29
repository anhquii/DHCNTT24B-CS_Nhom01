using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

/// <summary>Cửa sổ nhận sân ±15 phút và nhận đồng loạt (FR-011, BR-009).</summary>
public class CheckInOrderTests
{
    private static readonly DateOnly PlayDate = new(2027, 1, 10);

    private static readonly SystemPricingConfig Config = new(
        1, 8, 22, 17, 21, 80_000, 120_000, 50_000, 80_000, 199_000, 30, DateTimeOffset.UnixEpoch);

    [Theory]
    [InlineData(-15 * 60 - 1, ErrorCodes.CheckInTooEarly)]
    [InlineData(-15 * 60, null)]
    [InlineData(15 * 60, null)]
    [InlineData(15 * 60 + 1, ErrorCodes.CheckInExpired)]
    public void CheckIn_AtWindowEdges_FollowsFifteenMinuteRule(int secondsFromStart, string? expectedError)
    {
        var order = Order(new CourtSelection(1, [18]));
        var now = At(18).AddSeconds(secondsFromStart);

        if (expectedError is null)
        {
            var item = Assert.Single(order.CheckIn(now));
            Assert.Equal((ItemStatus.CheckedIn, now), (item.ItemStatus, item.CheckedInAt));
        }
        else
        {
            Assert.Equal(expectedError, Assert.Throws<DomainException>(() => order.CheckIn(now)).Code);
            Assert.Equal(ItemStatus.Confirmed, order.Items.Single().ItemStatus);
        }
    }

    [Fact]
    public void CheckIn_CourtsAtDifferentTimes_OnlyTakesThoseInWindow()
    {
        var order = Order(new CourtSelection(1, [18]), new CourtSelection(2, [18]), new CourtSelection(3, [20]));

        Assert.Equal([1, 2], order.CheckIn(At(18)).Select(i => i.CourtId));
        Assert.Equal(ErrorCodes.CheckInTooEarly, Assert.Throws<DomainException>(() => order.CheckIn(At(18))).Code);
        Assert.Equal([3], order.CheckIn(At(20)).Select(i => i.CourtId)); // cùng mã, lần sau nhận sân còn lại
    }

    [Fact]
    public void CheckIn_EverythingAlreadyCheckedIn_ReportsCodeNotFound()
    {
        var order = Order(new CourtSelection(1, [18]));
        order.CheckIn(At(18));

        Assert.Equal(ErrorCodes.CheckInCodeNotFound, Assert.Throws<DomainException>(() => order.CheckIn(At(18))).Code);
    }

    private static DateTimeOffset At(int hour) => VietnamTime.SlotStart(PlayDate, hour);

    private static BookingOrder Order(params CourtSelection[] selections)
        => BookingOrder.Create(Guid.NewGuid(), PlayDate, MembershipTier.Free, selections, [], Config, At(8));
}
