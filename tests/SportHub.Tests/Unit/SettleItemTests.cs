using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

/// <summary>Thu tiền còn lại và đóng ca (FR-013, FR-012b, BR-012).</summary>
public class SettleItemTests
{
    private static readonly DateOnly PlayDate = new(2027, 1, 10);

    private static readonly SystemPricingConfig Config = new(
        1, 8, 22, 17, 21, 80_000, 120_000, 50_000, 80_000, 199_000, 30, DateTimeOffset.UnixEpoch);

    [Fact]
    public void SettleItem_ScenarioB_CollectsEightyPercent()
    {
        var order = CheckedInOrder(MembershipTier.Pro, false, new CourtSelection(2, [16, 17]));
        var item = order.Items.Single();

        Assert.Equal(104_000, order.SettleItem(item.Id, At(16)));
        Assert.Equal((130_000, 0, ItemStatus.CheckedIn), (item.ItemPaidAmount, item.Remaining, item.ItemStatus));
        Assert.True(order.IsCodeActive);
    }

    [Theory]
    [InlineData(-1, ItemStatus.CheckedIn, true)]
    [InlineData(0, ItemStatus.Completed, false)] // đúng giờ kết thúc là hoàn tất
    public void SettleItem_AroundEndTime_CompletesOnlyWhenPlayTimeIsOver(int secondsFromEnd, ItemStatus expected, bool codeActive)
    {
        var order = CheckedInOrder(MembershipTier.Free, false, new CourtSelection(1, [16]));

        order.SettleItem(order.Items.Single().Id, At(17).AddSeconds(secondsFromEnd));

        Assert.Equal(expected, order.Items.Single().ItemStatus);
        Assert.Equal(codeActive, order.IsCodeActive);
    }

    [Fact]
    public void SettleItem_OtherCourtStillOpen_KeepsCodeActive()
    {
        var order = CheckedInOrder(MembershipTier.Free, false, new CourtSelection(1, [16]), new CourtSelection(2, [16, 17]));

        order.SettleItem(order.Items.First().Id, At(17));

        Assert.Equal([ItemStatus.Completed, ItemStatus.CheckedIn], order.Items.Select(i => i.ItemStatus));
        Assert.True(order.IsCodeActive);
        Assert.Equal(160_000, order.ActiveRemainingAmount); // 80% của 80.000 + 120.000
    }

    [Fact]
    public void SettleItem_NotCheckedIn_Rejected()
    {
        var order = NewOrder(MembershipTier.Free, false, new CourtSelection(1, [16]));

        AssertRejected(order, order.Items.Single().Id);
        Assert.Equal(16_000, order.Items.Single().ItemPaidAmount);
    }

    [Fact]
    public void SettleItem_AlreadyPaidInFull_Rejected()
    {
        var order = CheckedInOrder(MembershipTier.Free, true, new CourtSelection(1, [16]));

        AssertRejected(order, order.Items.Single().Id);
    }

    [Fact]
    public void SettleItem_UnknownItem_Rejected()
        => AssertRejected(CheckedInOrder(MembershipTier.Free, false, new CourtSelection(1, [16])), Guid.NewGuid());

    private static void AssertRejected(BookingOrder order, Guid itemId)
        => Assert.Equal(ErrorCodes.InvalidInput, Assert.Throws<DomainException>(() => order.SettleItem(itemId, At(16))).Code);

    private static DateTimeOffset At(int hour) => VietnamTime.SlotStart(PlayDate, hour);

    private static BookingOrder NewOrder(MembershipTier tier, bool payInFull, params CourtSelection[] selections)
    {
        var order = BookingOrder.Create(Guid.NewGuid(), PlayDate, tier, selections, [], Config, At(8));
        order.ConfirmPayment(payInFull, "123456", "qr");
        return order;
    }

    private static BookingOrder CheckedInOrder(MembershipTier tier, bool payInFull, params CourtSelection[] selections)
    {
        var order = NewOrder(tier, payInFull, selections);
        order.CheckIn(At(16));
        return order;
    }
}
