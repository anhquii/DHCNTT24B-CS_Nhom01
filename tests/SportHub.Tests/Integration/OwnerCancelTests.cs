using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportHub.Application.Features.Uc10WalkInBooking;
using SportHub.Application.Features.Uc12CounterSettlement;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Integration;

/// <summary>UC-13 Chủ sân hủy lịch đặt qua HTTP trên PostgreSQL thật (FR-007, D-02, BR-010, BR-012).</summary>
[Collection(PostgresCollection.Name)]
public class OwnerCancelTests : IAsyncLifetime
{
    private static int _dayOffset = 800;

    private readonly PostgresFixture _fx;
    private readonly TestClock _clock = new();
    private readonly ApiFactory _factory;
    private readonly HttpClient _owner;
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public OwnerCancelTests(PostgresFixture fx)
    {
        _fx = fx;
        _clock.Now = At(9);
        _factory = new ApiFactory(fx.ConnectionString, _clock);
        _owner = _factory.CreateClientAs(fx.TestOwnerId, "OWNER");
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task Cancel_ConfirmedItem_RefundsFullPaidAmountReleasesSlotsAndWritesAuditLog()
    {
        var order = await BookAsync(checkedIn: false, payInFull: false, (1, [18, 19]));
        var itemId = order.Items[0].ItemId;

        var res = await _owner.PostAsync($"/api/owner/items/{itemId}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(48_000, body.GetProperty("refundedAmount").GetInt32());
        Assert.Equal(0, body.GetProperty("orderRemainingAmount").GetInt32());
        Assert.Equal("CANCELLED_BY_OWNER", body.GetProperty("orderStatus").GetString());
        Assert.False(body.GetProperty("isCodeActive").GetBoolean());

        await using var db = _fx.CreateContext();
        var item = await db.BookingCourtItems.Include(i => i.Slots).SingleAsync(i => i.Id == itemId);
        Assert.Equal(ItemStatus.CancelledByOwner, item.ItemStatus);
        Assert.Equal(48_000, item.RefundedAmount);
        Assert.All(item.Slots, s => Assert.False(s.IsActiveSlot));

        var refundTx = await db.PaymentTransactions.SingleAsync(p =>
            p.BookingCourtItemId == itemId && p.TxType == TransactionType.DepositRefund);
        Assert.Equal(48_000, refundTx.Amount);

        var logs = await db.AuditLogs.Where(l => l.EntityId == itemId.ToString()).ToListAsync();
        Assert.Contains(logs, l => l.ActionType == "DEPOSIT_REFUND" && l.ActorUserId == _fx.TestOwnerId);
        Assert.Contains(logs, l => l.ActionType == "ITEM_CANCELLED_OWNER" && l.ActorUserId == _fx.TestOwnerId);
    }

    [Fact]
    public async Task Cancel_CheckedInBeforeStart_RefundsFullAndReleasesAllSlots()
    {
        // D-02: Khách đã Check-in sớm lúc 17:50 cho ca 18:00-20:00, Chủ sân hủy lúc 17:55 (< StartTime) -> hoàn 100%, nhả cả 2 ô
        _clock.Now = At(18).AddMinutes(-10);
        using var scope = _factory.Services.CreateScope();
        var walkIn = scope.ServiceProvider.GetRequiredService<WalkInBookingUseCase>();
        var order = await walkIn.CreateAsync("Khách hủy", null, _playDate,
            [new CourtSelection(1, [18, 19])], true, default, _fx.TestOwnerId);
        var itemId = order.Items[0].ItemId;

        _clock.Now = At(18).AddMinutes(-5);
        var res = await _owner.PostAsync($"/api/owner/items/{itemId}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(240_000, body.GetProperty("refundedAmount").GetInt32());

        await using var db = _fx.CreateContext();
        var slots = await db.BookingSlots.Where(s => s.BookingCourtItemId == itemId).OrderBy(s => s.SlotHour).ToListAsync();
        Assert.All(slots, s => Assert.False(s.IsActiveSlot));
    }

    [Fact]
    public async Task Cancel_AtOrAfterStartTime_Returns422CancelTooLate()
    {
        var order = await BookAsync(checkedIn: true, payInFull: false, (1, [18, 19]));
        var itemId = order.Items[0].ItemId;
        _clock.Now = At(18); // đúng mốc bắt đầu ca chơi -> không được hủy nữa

        var res = await _owner.PostAsync($"/api/owner/items/{itemId}/cancel", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, res.StatusCode);
        var problem = JsonDocument.Parse(await res.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(ErrorCodes.CancelTooLate, problem.GetProperty("code").GetString());

        await using var db = _fx.CreateContext();
        var slots = await db.BookingSlots.Where(s => s.BookingCourtItemId == itemId).ToListAsync();
        Assert.All(slots, s => Assert.True(s.IsActiveSlot));
    }

    [Fact]
    public async Task Cancel_CompletedItem_ReturnsInvalidInput()
    {
        var order = await BookAsync(checkedIn: true, payInFull: false, (1, [18, 19]));
        var itemId = order.Items[0].ItemId;
        _clock.Now = At(20);
        using (var scope = _factory.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<CounterSettlementUseCase>().SettleAsync(itemId, default, _fx.TestOwnerId);

        var res = await _owner.PostAsync($"/api/owner/items/{itemId}/cancel", null);
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var problem = JsonDocument.Parse(await res.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(ErrorCodes.InvalidInput, problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Cancel_AsCustomer_ReturnsForbidden()
    {
        var customer = _factory.CreateClientAs(Guid.NewGuid(), "CUSTOMER");
        var res = await customer.PostAsync($"/api/owner/items/{Guid.NewGuid()}/cancel", null);
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    private async Task<WalkInReceipt> BookAsync(bool checkedIn, bool payInFull, params (int Court, int[] Hours)[] items)
    {
        _clock.Now = checkedIn ? At(18) : At(9);
        using var scope = _factory.Services.CreateScope();
        var walkIn = scope.ServiceProvider.GetRequiredService<WalkInBookingUseCase>();
        return await walkIn.CreateAsync("Khách hủy", null, _playDate,
            items.Select(i => new CourtSelection(i.Court, i.Hours)).ToList(), payInFull, default, _fx.TestOwnerId);
    }

    private DateTimeOffset At(int hour) => VietnamTime.SlotStart(_playDate, hour);
}
