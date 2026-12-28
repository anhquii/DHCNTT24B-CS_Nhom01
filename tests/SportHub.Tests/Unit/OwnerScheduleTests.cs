using Moq;
using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc09OwnerSchedule;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;

namespace SportHub.Tests.Unit;

/// <summary>UC-09: trạng thái từng ô trên lưới điều phối theo giờ Việt Nam (BR-001, D-01).</summary>
public class OwnerScheduleTests
{
    private static readonly DateOnly PlayDate = new(2026, 12, 30);

    [Theory]
    [InlineData(9, 59, 9, "ONGOING")]
    [InlineData(10, 0, 9, "PAST")] // ô 09:00 vừa hết
    [InlineData(10, 0, 10, "ONGOING")] // đúng giờ bắt đầu là đang diễn ra
    [InlineData(10, 0, 11, "AVAILABLE")]
    public async Task GetAsync_EmptySlot_StatusFollowsCurrentTime(int hour, int minute, int slotHour, string expected)
    {
        var grid = await UseCase(At(hour, minute)).GetAsync(PlayDate);

        Assert.Equal(expected, Slot(grid, 1, slotHour).Status);
    }

    [Fact]
    public async Task GetAsync_BookedSlotInPast_StaysBookedWithItemInfo()
    {
        var order = Order(new CourtSelection(1, [18, 19]));

        var grid = await UseCase(At(21, 0), new OrderWithCustomer(order, "Nguyễn Văn A")).GetAsync(PlayDate);

        var slot = Slot(grid, 1, 18);
        Assert.Equal("BOOKED", slot.Status);
        Assert.Same(slot.Booking, Slot(grid, 1, 19).Booking);
        var booking = slot.Booking!;
        Assert.Equal((order.Id, order.Items.Single().Id), (booking.OrderId, booking.ItemId));
        Assert.Equal(("Nguyễn Văn A", "123456", "CONFIRMED"), (booking.CustomerName, booking.CheckInCode, booking.ItemStatus));
        Assert.Equal((At(18, 0), At(20, 0), 192_000), (booking.StartTime, booking.EndTime, booking.RemainingAmount));
        Assert.Null(Slot(grid, 2, 18).Booking);
    }

    [Fact]
    public async Task GetAsync_NoDate_UsesTodayInVietnam()
    {
        // 18:30 UTC ngày 29 là 01:30 ngày 30 ở Việt Nam
        var grid = await UseCase(new DateTimeOffset(2026, 12, 29, 18, 30, 0, TimeSpan.Zero)).GetAsync(null);

        Assert.Equal(PlayDate, grid.PlayDate);
    }

    [Fact]
    public async Task GetAsync_BookingOutsideNewOpeningHours_IsStillShown()
    {
        // Đơn 21:00 đặt trước khi Chủ sân đổi giờ đóng cửa thành 20:00
        var order = Order(new CourtSelection(1, [21]));

        var grid = await UseCase(At(7, 0), closeHour: 20, orders: new OrderWithCustomer(order, "A")).GetAsync(PlayDate);

        Assert.Equal("BOOKED", Slot(grid, 1, 21).Status);
        Assert.Equal(19, grid.Courts.Single(c => c.CourtId == 2).Slots[^1].SlotHour);
    }

    private static DateTimeOffset At(int hour, int minute) => VietnamTime.SlotStart(PlayDate, hour).AddMinutes(minute);

    private static OwnerSlot Slot(OwnerScheduleGrid grid, int courtId, int hour)
        => grid.Courts.Single(c => c.CourtId == courtId).Slots.Single(s => s.SlotHour == hour);

    private static BookingOrder Order(CourtSelection selection)
    {
        var order = BookingOrder.Create(Guid.NewGuid(), PlayDate, MembershipTier.Free, [selection], [], Config(22), At(7, 0));
        order.ConfirmPayment(payInFull: false, "123456", "qr");
        return order;
    }

    private static SystemPricingConfig Config(int closeHour)
        => new(1, 8, closeHour, 17, 21, 80_000, 120_000, 50_000, 80_000, 199_000, 30, DateTimeOffset.UnixEpoch);

    private static OwnerScheduleUseCase UseCase(DateTimeOffset now, params OrderWithCustomer[] orders)
        => UseCase(now, 22, orders);

    private static OwnerScheduleUseCase UseCase(DateTimeOffset now, int closeHour, params OrderWithCustomer[] orders)
    {
        var schedule = new Mock<IOwnerScheduleRepository>();
        schedule.Setup(r => r.ListCourtsAsync(default)).ReturnsAsync([new Court(1, 1, "Sân 1"), new Court(2, 2, "Sân 2")]);
        schedule.Setup(r => r.ListOrdersOnCourtAsync(PlayDate, default)).ReturnsAsync(orders);
        var bookings = new Mock<IBookingRepository>();
        bookings.Setup(r => r.GetPricingConfigAsync(default)).ReturnsAsync(Config(closeHour));
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(now);
        return new OwnerScheduleUseCase(schedule.Object, bookings.Object, clock.Object);
    }
}
