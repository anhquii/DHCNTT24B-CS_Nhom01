using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportHub.Application.Features.Uc10WalkInBooking;
using SportHub.Application.Features.Uc16AutoCancelNoShow;
using SportHub.Application.Features.Uc17AutoComplete;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;

namespace SportHub.Tests.Integration;

/// <summary>UC-16 tự hủy quá hạn Check-in (FR-012a) và UC-17 tự đóng ca hoàn tất (FR-012b) trên PostgreSQL thật.</summary>
[Collection(PostgresCollection.Name)]
public class BookingMaintenanceTests : IAsyncLifetime
{
    private static int _dayOffset = 900;

    private readonly PostgresFixture _fx;
    private readonly TestClock _clock = new();
    private readonly ApiFactory _factory;
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public BookingMaintenanceTests(PostgresFixture fx)
    {
        _fx = fx;
        _clock.Now = At(9);
        _factory = new ApiFactory(fx.ConnectionString, _clock);
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task AutoCancelNoShow_At15Minutes_DoesNotCancel_After15Minutes_CancelsWithZeroRefundAndReleasesFutureSlots()
    {
        var order = await BookAsync(checkedIn: false, payInFull: false, (1, [18, 19]));
        var itemId = order.Items[0].ItemId;

        // Đúng mốc +15 phút vẫn trong cửa sổ Check-in (BR-009) -> hạng mục này chưa bị hủy
        _clock.Now = At(18).AddMinutes(15);
        using (var scope = _factory.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<AutoCancelNoShowUseCase>().RunAsync();
        await using (var dbCheck = _fx.CreateContext())
            Assert.Equal(ItemStatus.Confirmed, (await dbCheck.BookingCourtItems.SingleAsync(i => i.Id == itemId)).ItemStatus);

        // Quá 15 phút (18:16) -> tự hủy NO_SHOW_CANCELLED, không hoàn tiền, nhả ô 19:00, giữ ô 18:00
        _clock.Now = At(18).AddMinutes(16);
        using (var scope = _factory.Services.CreateScope())
            Assert.True(await scope.ServiceProvider.GetRequiredService<AutoCancelNoShowUseCase>().RunAsync() >= 1);

        await using var db = _fx.CreateContext();
        var item = await db.BookingCourtItems.Include(i => i.Slots).SingleAsync(i => i.Id == itemId);
        Assert.Equal(ItemStatus.NoShowCancelled, item.ItemStatus);
        Assert.Equal(0, item.RefundedAmount);

        var slots = item.Slots.OrderBy(s => s.SlotHour).ToList();
        Assert.True(slots[0].IsActiveSlot);  // 18:00 đã bắt đầu -> giữ nguyên
        Assert.False(slots[1].IsActiveSlot); // 19:00 chưa bắt đầu -> giải phóng

        Assert.False((await db.BookingOrders.SingleAsync(o => o.Id == order.OrderId)).IsCodeActive);
        Assert.DoesNotContain(await db.PaymentTransactions.Where(p => p.BookingOrderId == order.OrderId).ToListAsync(),
            p => p.TxType == TransactionType.DepositRefund);
        Assert.Contains(await db.AuditLogs.Where(l => l.EntityId == itemId.ToString()).ToListAsync(),
            l => l.ActionType == "ITEM_CANCELLED_NOSHOW" && l.ActorUserId == null);
    }

    [Fact]
    public async Task AutoComplete_OnlyClosesCheckedInItemWhenFullyPaidAndTimeIsOver()
    {
        var unpaid = await BookAsync(checkedIn: true, payInFull: false, (1, [18, 19]));
        var paid = await BookAsync(checkedIn: true, payInFull: true, (2, [18, 19]));

        // Chưa hết giờ (19:59) -> cả hai hạng mục chưa đóng
        _clock.Now = At(19).AddMinutes(59);
        using (var scope = _factory.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<AutoCompleteUseCase>().RunAsync();
        await using (var dbCheck = _fx.CreateContext())
        {
            Assert.Equal(ItemStatus.CheckedIn, (await dbCheck.BookingCourtItems.SingleAsync(i => i.Id == unpaid.Items[0].ItemId)).ItemStatus);
            Assert.Equal(ItemStatus.CheckedIn, (await dbCheck.BookingCourtItems.SingleAsync(i => i.Id == paid.Items[0].ItemId)).ItemStatus);
        }

        // Đúng giờ kết thúc (20:00) -> chỉ đóng đơn đã thu đủ, đơn còn nợ giữ nguyên CHECKED_IN
        _clock.Now = At(20);
        using (var scope = _factory.Services.CreateScope())
            Assert.True(await scope.ServiceProvider.GetRequiredService<AutoCompleteUseCase>().RunAsync() >= 1);

        await using var db = _fx.CreateContext();
        Assert.Equal(ItemStatus.CheckedIn, (await db.BookingCourtItems.SingleAsync(i => i.Id == unpaid.Items[0].ItemId)).ItemStatus);
        Assert.Equal(ItemStatus.Completed, (await db.BookingCourtItems.SingleAsync(i => i.Id == paid.Items[0].ItemId)).ItemStatus);
        Assert.False((await db.BookingOrders.SingleAsync(o => o.Id == paid.OrderId)).IsCodeActive);
    }

    private async Task<WalkInReceipt> BookAsync(bool checkedIn, bool payInFull, params (int Court, int[] Hours)[] items)
    {
        _clock.Now = checkedIn ? At(18) : At(9);
        using var scope = _factory.Services.CreateScope();
        var walkIn = scope.ServiceProvider.GetRequiredService<WalkInBookingUseCase>();
        return await walkIn.CreateAsync("Khách nền", null, _playDate,
            items.Select(i => new CourtSelection(i.Court, i.Hours)).ToList(), payInFull);
    }

    private DateTimeOffset At(int hour) => VietnamTime.SlotStart(_playDate, hour);
}
