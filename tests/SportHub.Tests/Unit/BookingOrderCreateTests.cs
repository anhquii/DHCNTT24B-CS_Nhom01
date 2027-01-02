using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

/// <summary>Luật tạo đơn online: BR-001, 002, 004, 006, 008 (UC-04).</summary>
public class BookingOrderCreateTests
{
    private static readonly Guid Me = Guid.NewGuid();
    private static readonly Guid Other = Guid.NewGuid();
    private static readonly DateOnly PlayDate = new(2027, 1, 10);

    // 10:30 giờ Việt Nam ngày chơi
    private static readonly DateTimeOffset Now = new(2027, 1, 10, 3, 30, 0, TimeSpan.Zero);

    private static readonly SystemPricingConfig Config = new(
        id: 1, openHour: 8, closeHour: 22, peakStartHour: 17, peakEndHour: 21,
        normalPriceFree: 80_000, peakPriceFree: 120_000,
        normalPricePro: 50_000, peakPricePro: 80_000,
        proPlanPrice: 199_000, proDurationDays: 30,
        updatedAt: DateTimeOffset.UnixEpoch);

    private static CourtSelection Court(int courtId, params int[] hours) => new(courtId, hours);

    private static BookingOrder Create(MembershipTier tier, CourtSelection[] selections, params ActiveSlot[] active)
        => BookingOrder.Create(Me, PlayDate, tier, selections, active, Config, Now);

    private static void AssertRejected(string code, MembershipTier tier, CourtSelection[] selections, params ActiveSlot[] active)
        => Assert.Equal(code, Assert.Throws<DomainException>(() => Create(tier, selections, active)).Code);

    [Fact]
    public void Create_ScenarioA_ThreePeakCourts_TotalsAndDepositMatch()
    {
        var order = Create(MembershipTier.Free, [Court(1, 18, 19), Court(2, 18, 19), Court(3, 18, 19)]);
        order.ConfirmPayment(payInFull: false, "084910", "qr");

        Assert.All(order.Items, i => Assert.Equal(240_000, i.Subtotal));
        Assert.All(order.Items, i => Assert.Equal(48_000, i.ItemPaidAmount));
        Assert.Equal(576_000, order.ActiveRemainingAmount); // 80% của 720.000
        Assert.True(order.IsCodeActive);
    }

    [Fact]
    public void Create_ScenarioB_ProAcrossPeakBoundary_TotalsAndDepositMatch()
    {
        var item = Assert.Single(Create(MembershipTier.Pro, [Court(2, 17, 16)]).Items); // gửi lộn thứ tự vẫn được

        Assert.Equal(130_000, item.Subtotal);
        Assert.Equal(26_000, item.DepositAmount);
        Assert.Equal(new DateTimeOffset(2027, 1, 10, 9, 0, 0, TimeSpan.Zero), item.StartTime);
        Assert.Equal(new DateTimeOffset(2027, 1, 10, 11, 0, 0, TimeSpan.Zero), item.EndTime);
    }

    [Fact]
    public void ConfirmPayment_InFull_LeavesNothingToCollect()
    {
        var order = Create(MembershipTier.Free, [Court(1, 16, 17)]);

        order.ConfirmPayment(payInFull: true, "112345", "qr");

        Assert.Equal(200_000, order.Items.Single().ItemPaidAmount);
        Assert.True(order.IsFullyPaid);
    }

    [Theory]
    [InlineData(9)]
    [InlineData(10)] // đang diễn ra, kênh online cũng không đặt được
    public void Create_SlotAlreadyStarted_Rejected(int hour)
        => AssertRejected(ErrorCodes.SlotInPast, MembershipTier.Pro, [Court(1, hour)]);

    [Fact]
    public void Create_PlayDateSixDaysAhead_Allowed()
    {
        var order = BookingOrder.Create(Me, PlayDate.AddDays(6), MembershipTier.Free, [Court(1, 18)], [], Config, Now);

        Assert.Single(order.Items);
    }

    [Fact]
    public void Create_PlayDateSevenDaysAhead_RejectedWithBookingDateOutOfRange()
    {
        var ex = Assert.Throws<DomainException>(() =>
            BookingOrder.Create(Me, PlayDate.AddDays(7), MembershipTier.Pro, [Court(1, 18)], [], Config, Now));

        Assert.Equal(ErrorCodes.BookingDateOutOfRange, ex.Code);
    }

    [Fact]
    public void Create_ProWithHoleInCourt_RejectedAsNotContiguous()
        => AssertRejected(ErrorCodes.SlotsNotContiguous, MembershipTier.Pro, [Court(1, 14, 16)]);

    [Fact]
    public void Create_FreeSelectsTwoSlotsOneHourApart_RejectedAsGap()
        => AssertRejected(ErrorCodes.FreeTierGap, MembershipTier.Free, [Court(1, 14, 16)]);

    [Theory]
    [InlineData(12)]
    [InlineData(16)]
    public void Create_FreeLeavesOneHourGapWithOwnBooking_Rejected(int ownHour)
        => AssertRejected(ErrorCodes.FreeTierGap, MembershipTier.Free, [Court(1, 14)], new ActiveSlot(1, ownHour, Me));

    [Fact]
    public void Create_ProLeavesOneHourGapWithOwnBooking_Allowed()
        => Assert.Single(Create(MembershipTier.Pro, [Court(1, 14)], new ActiveSlot(1, 12, Me)).Items);

    [Fact]
    public void Create_FreeGapHourAlreadyTakenByOther_Allowed()
        => Assert.Single(Create(MembershipTier.Free, [Court(1, 14)],
            new ActiveSlot(1, 12, Me), new ActiveSlot(1, 13, Other)).Items);

    [Fact]
    public void Create_FreeNearbyBookingsThatDoNotCreateGap_Allowed()
        => Assert.Single(Create(MembershipTier.Free, [Court(1, 14)],
            new ActiveSlot(1, 13, Me),    // liền kề
            new ActiveSlot(1, 17, Me),    // cách 2 giờ
            new ActiveSlot(2, 12, Me),    // sân khác
            new ActiveSlot(1, 16, Other)) // của người khác
            .Items);

    [Fact]
    public void Create_FreeHasOldGapElsewhere_NotBlockedByIt()
        => Assert.Single(Create(MembershipTier.Free, [Court(1, 20)],
            new ActiveSlot(1, 13, Me), new ActiveSlot(1, 15, Me)).Items);

    public static TheoryData<CourtSelection[]> InvalidSelections => new()
    {
        Array.Empty<CourtSelection>(),
        new[] { Court(1) },
        new[] { Court(1, 7) },            // trước giờ mở cửa
        new[] { Court(1, 21, 22) },       // sau giờ đóng cửa
        new[] { Court(1, 14), Court(1, 15) }, // một sân hai hạng mục (BR-002)
        Enumerable.Range(1, 7).Select(n => Court(n, 14)).ToArray(),
    };

    [Theory]
    [MemberData(nameof(InvalidSelections))]
    public void Create_InvalidSelection_Rejected(CourtSelection[] selections)
        => AssertRejected(ErrorCodes.InvalidInput, MembershipTier.Pro, selections);

    [Theory]
    [InlineData(new[] { 2 }, 51_904, "251904")]
    [InlineData(new[] { 2 }, 7, "200007")]
    [InlineData(new[] { 1, 2, 3 }, 84_910, "084910")]
    public void BuildCheckInCode_ByCourtCount_UsesCourtNumberOrZeroPrefix(int[] courtNumbers, int suffix, string expected)
        => Assert.Equal(expected, BookingOrder.BuildCheckInCode(courtNumbers, suffix));
}
