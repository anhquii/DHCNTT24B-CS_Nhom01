using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc10WalkInBooking;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Integration;

/// <summary>UC-11 qua HTTP trên PostgreSQL thật: mã 6 số, QR có chữ ký, bấm đồng thời.</summary>
[Collection(PostgresCollection.Name)]
public class CheckInTests : IAsyncLifetime
{
    private static int _dayOffset = 600;

    private readonly PostgresFixture _fx;
    private readonly TestClock _clock = new();
    private readonly ApiFactory _factory;
    private readonly HttpClient _owner;
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public CheckInTests(PostgresFixture fx)
    {
        _fx = fx;
        _clock.Now = At(9);
        _factory = new ApiFactory(fx.ConnectionString, _clock);
        _owner = _factory.CreateClientAs(Guid.NewGuid(), "OWNER");
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task PreviewThenConfirm_ByCodeOrQr_ChecksInAllCourtsAndShowsRemaining(bool useQr)
    {
        // Kịch bản A sau khi hủy một sân: 02 sân 18:00–20:00 đã cọc, còn thu 384.000
        var receipt = await BookAsync(new CourtSelection(1, [18, 19]), new CourtSelection(2, [18, 19]));
        var code = useQr ? receipt.QrPayload : receipt.CheckInCode;
        _clock.Now = At(18).AddMinutes(-10);

        var preview = await ReadAsync(await _owner.GetAsync(Url(code)));
        Assert.Equal(384_000, preview.GetProperty("remainingAmount").GetInt32());
        Assert.Equal(["CONFIRMED", "CONFIRMED"], Statuses(preview));
        Assert.Equal([ItemStatus.Confirmed, ItemStatus.Confirmed], await SavedStatusesAsync(receipt.OrderId));

        var confirmed = await ReadAsync(await _owner.PostAsync(Url(code), null));
        Assert.Equal(["CHECKED_IN", "CHECKED_IN"], Statuses(confirmed));
        Assert.Equal([ItemStatus.CheckedIn, ItemStatus.CheckedIn], await SavedStatusesAsync(receipt.OrderId));
    }

    [Fact]
    public async Task Confirm_ManyTimesAtOnce_OnlyFirstSucceeds()
    {
        var receipt = await BookAsync(new CourtSelection(1, [18]));
        _clock.Now = At(18);

        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => _owner.PostAsync(Url(receipt.CheckInCode), null)));

        Assert.Single(responses, r => r.IsSuccessStatusCode);
        foreach (var res in responses.Where(r => !r.IsSuccessStatusCode))
            await AssertProblemAsync(res, HttpStatusCode.NotFound, ErrorCodes.CheckInCodeNotFound);
    }

    [Theory]
    [InlineData(-16, ErrorCodes.CheckInTooEarly)]
    [InlineData(16, ErrorCodes.CheckInExpired)]
    public async Task Confirm_OutsideWindow_Returns422AndChangesNothing(int minutesFromStart, string code)
    {
        var receipt = await BookAsync(new CourtSelection(1, [18]));
        _clock.Now = At(18).AddMinutes(minutesFromStart);

        await AssertProblemAsync(await _owner.PostAsync(Url(receipt.CheckInCode), null), HttpStatusCode.UnprocessableEntity, code);
        Assert.Equal([ItemStatus.Confirmed], await SavedStatusesAsync(receipt.OrderId));
    }

    [Fact]
    public async Task Preview_CancelledCourt_IsLeftOut()
    {
        var receipt = await BookAsync(new CourtSelection(1, [18]), new CourtSelection(2, [18]));
        await ExecuteAsync($"UPDATE booking_court_item SET item_status = 'CANCELLED_BY_USER', cancelled_at = now() WHERE booking_order_id = {receipt.OrderId} AND court_id = 1");
        _clock.Now = At(18);

        var preview = await ReadAsync(await _owner.GetAsync(Url(receipt.CheckInCode)));

        Assert.Equal(2, Assert.Single(preview.GetProperty("items").EnumerateArray()).GetProperty("courtId").GetInt32());
        Assert.Equal(96_000, preview.GetProperty("remainingAmount").GetInt32());
    }

    [Fact]
    public async Task Preview_InvalidCodeOrQr_AllReturnSame404()
    {
        var receipt = await BookAsync(new CourtSelection(1, [18]));
        var qr = receipt.QrPayload;
        _clock.Now = At(18);
        var tampered = qr[..^1] + (qr[^1] == 'A' ? 'B' : 'A');

        foreach (var code in new[] { "999999", "12345", "abc", tampered })
            await AssertProblemAsync(await _owner.GetAsync(Url(code)), HttpStatusCode.NotFound, ErrorCodes.CheckInCodeNotFound);

        _clock.Now = At(19).AddSeconds(1); // QR hết hạn khi hết giờ chơi
        await AssertProblemAsync(await _owner.GetAsync(Url(qr)), HttpStatusCode.NotFound, ErrorCodes.CheckInCodeNotFound);
    }

    [Fact]
    public async Task Preview_CodeOfFullyCancelledOrder_Returns404ForCodeAndQr()
    {
        var receipt = await BookAsync(new CourtSelection(1, [18]));
        await ExecuteAsync($"UPDATE booking_order SET is_code_active = false WHERE id = {receipt.OrderId}");
        _clock.Now = At(18);

        foreach (var code in new[] { receipt.CheckInCode, receipt.QrPayload })
            await AssertProblemAsync(await _owner.GetAsync(Url(code)), HttpStatusCode.NotFound, ErrorCodes.CheckInCodeNotFound);
    }

    [Fact]
    public async Task Confirm_CustomerToken_Returns403()
        => await AssertProblemAsync(
            await _factory.CreateClientAs(Guid.NewGuid(), "CUSTOMER").PostAsync(Url("123456"), null),
            HttpStatusCode.Forbidden, ErrorCodes.Forbidden);

    private static string Url(string code) => $"/api/owner/check-in/{code}";

    private DateTimeOffset At(int hour) => VietnamTime.SlotStart(_playDate, hour);

    private async Task<WalkInReceipt> BookAsync(params CourtSelection[] selections)
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<WalkInBookingUseCase>()
            .CreateAsync(null, null, _playDate, selections, payInFull: false);
    }

    private async Task ExecuteAsync(FormattableString sql)
    {
        await using var db = _fx.CreateContext();
        Assert.Equal(1, await db.Database.ExecuteSqlAsync(sql));
    }

    private async Task<List<ItemStatus>> SavedStatusesAsync(Guid orderId)
    {
        await using var db = _fx.CreateContext();
        return await db.BookingCourtItems.Where(i => i.BookingOrderId == orderId).Select(i => i.ItemStatus).ToListAsync();
    }

    private static IEnumerable<string?> Statuses(JsonElement result)
        => result.GetProperty("items").EnumerateArray().Select(i => i.GetProperty("itemStatus").GetString());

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

    private sealed class TestClock : IClock
    {
        public DateTimeOffset Now { get; set; }
    }
}
