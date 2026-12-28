using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportHub.Application.Features.Uc10WalkInBooking;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Integration;

/// <summary>UC-12 qua HTTP trên PostgreSQL thật: thu tiền, chứng từ, bấm đồng thời, đóng ca.</summary>
[Collection(PostgresCollection.Name)]
public class CounterSettlementTests : IAsyncLifetime
{
    private static int _dayOffset = 700;

    private readonly PostgresFixture _fx;
    private readonly TestClock _clock = new();
    private readonly ApiFactory _factory;
    private readonly HttpClient _owner;
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public CounterSettlementTests(PostgresFixture fx)
    {
        _fx = fx;
        _factory = new ApiFactory(fx.ConnectionString, _clock);
        _owner = _factory.CreateClientAs(Guid.NewGuid(), "OWNER");
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Theory]
    [InlineData(18, "CHECKED_IN", true)]
    [InlineData(20, "COMPLETED", false)]
    public async Task Settle_CheckedInItem_SavesPaymentAndClosesWhenTimeIsOver(int hour, string status, bool codeActive)
    {
        var order = await BookAsync(checkedIn: true, payInFull: false);
        _clock.Now = At(hour);

        var receipt = await ReadAsync(await SettleAsync(order.Items[0].ItemId));

        Assert.Equal(192_000, receipt.GetProperty("collectedAmount").GetInt32());
        Assert.Equal(status, receipt.GetProperty("itemStatus").GetString());
        Assert.Equal(0, receipt.GetProperty("orderRemainingAmount").GetInt32());
        await using var db = _fx.CreateContext();
        Assert.Equal(240_000, (await db.BookingCourtItems.SingleAsync(i => i.Id == order.Items[0].ItemId)).ItemPaidAmount);
        Assert.Equal(codeActive, (await db.BookingOrders.SingleAsync(o => o.Id == order.OrderId)).IsCodeActive);
        var payment = await db.PaymentTransactions.SingleAsync(p => p.BookingCourtItemId == order.Items[0].ItemId);
        Assert.Equal((TransactionType.CounterSettlement, 192_000, order.OrderId, _clock.Now),
            (payment.TxType, payment.Amount, payment.BookingOrderId, payment.CreatedAt));
    }

    [Fact]
    public async Task Settle_ManyTimesAtOnce_CollectsOnce()
    {
        var item = (await BookAsync(checkedIn: true, payInFull: false)).Items[0].ItemId;

        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => SettleAsync(item)));

        Assert.Single(responses, r => r.IsSuccessStatusCode);
        foreach (var res in responses.Where(r => !r.IsSuccessStatusCode))
            await AssertProblemAsync(res, HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);
        Assert.Equal(1, await CountPaymentsAsync(item));
    }

    [Theory]
    [InlineData(false, false)] // chưa nhận sân
    [InlineData(true, true)] // đã trả 100%
    public async Task Settle_NothingToCollect_Returns400AndSavesNothing(bool checkedIn, bool payInFull)
    {
        var item = (await BookAsync(checkedIn, payInFull)).Items[0].ItemId;

        await AssertProblemAsync(await SettleAsync(item), HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);
        Assert.Equal(0, await CountPaymentsAsync(item));
    }

    [Fact]
    public async Task Settle_UnknownItem_Returns400()
        => await AssertProblemAsync(await SettleAsync(Guid.NewGuid()), HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);

    [Fact]
    public async Task Settle_CustomerToken_Returns403()
        => await AssertProblemAsync(
            await _factory.CreateClientAs(Guid.NewGuid(), "CUSTOMER").PostAsync($"/api/owner/items/{Guid.NewGuid()}/settle", null),
            HttpStatusCode.Forbidden, ErrorCodes.Forbidden);

    private Task<HttpResponseMessage> SettleAsync(Guid itemId) => _owner.PostAsync($"/api/owner/items/{itemId}/settle", null);

    private DateTimeOffset At(int hour) => VietnamTime.SlotStart(_playDate, hour);

    /// <summary>Đơn quầy Sân 1, 18:00–20:00, 240.000đ. Đặt lúc 18:00 thì vào thẳng CHECKED_IN.</summary>
    private async Task<WalkInReceipt> BookAsync(bool checkedIn, bool payInFull)
    {
        _clock.Now = At(checkedIn ? 18 : 9);
        await using var scope = _factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<WalkInBookingUseCase>()
            .CreateAsync(null, null, _playDate, [new CourtSelection(1, [18, 19])], payInFull);
    }

    private async Task<int> CountPaymentsAsync(Guid itemId)
    {
        await using var db = _fx.CreateContext();
        return await db.PaymentTransactions.CountAsync(p => p.BookingCourtItemId == itemId);
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage res)
    {
        var text = await res.Content.ReadAsStringAsync();
        Assert.True(res.IsSuccessStatusCode, text);
        return JsonDocument.Parse(text).RootElement;
    }

    private static async Task AssertProblemAsync(HttpResponseMessage res, HttpStatusCode status, string code)
    {
        Assert.Equal(status, res.StatusCode);
        using var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        Assert.Equal(code, body.RootElement.GetProperty("code").GetString());
    }
}
