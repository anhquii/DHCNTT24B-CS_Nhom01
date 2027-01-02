using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportHub.Application.Features.Uc04BookOnline;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Errors;
using SportHub.Infrastructure.Identity;

namespace SportHub.Tests.Integration;

/// <summary>UC-09 qua HTTP trên PostgreSQL thật: lưới ngày, thông tin đơn và quyền truy cập.</summary>
[Collection(PostgresCollection.Name)]
public class OwnerScheduleApiTests : IAsyncLifetime
{
    private static int _dayOffset = 400;

    private readonly PostgresFixture _fx;
    private readonly ApiFactory _factory;
    private readonly TestClock _clock;
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public OwnerScheduleApiTests(PostgresFixture fx)
    {
        _fx = fx;
        _clock = new TestClock { Now = VietnamTime.SlotStart(_playDate, 7) };
        _factory = new ApiFactory(fx.ConnectionString, _clock);
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task Get_DayWithOneOrder_ReturnsSixCourtsAndBookingDetails()
    {
        var order = await BookAsync(new CourtSelection(2, [18, 19]), new CourtSelection(3, [18]));

        var courts = (await GetGridAsync()).GetProperty("courts").EnumerateArray().ToList();

        Assert.Equal([1, 2, 3, 4, 5, 6], courts.Select(c => c.GetProperty("courtNumber").GetInt32()));
        Assert.All(courts, c => Assert.Equal(14, c.GetProperty("slots").GetArrayLength()));
        var slots = courts.SelectMany(c => c.GetProperty("slots").EnumerateArray()).ToList();
        Assert.Equal(3, slots.Count(s => s.GetProperty("status").GetString() == "BOOKED"));
        Assert.Equal(81, slots.Count(s => s.GetProperty("status").GetString() == "AVAILABLE"));
        var booking = Slot(courts, 2, 18).GetProperty("booking");
        Assert.Equal(order.Id, booking.GetProperty("orderId").GetGuid());
        Assert.Equal(order.CheckInCode, booking.GetProperty("checkInCode").GetString());
        Assert.Equal("Khách điều phối", booking.GetProperty("customerName").GetString());
        Assert.Equal("CONFIRMED", booking.GetProperty("itemStatus").GetString());
        Assert.Equal(192_000, booking.GetProperty("remainingAmount").GetInt32());
    }

    [Fact]
    public async Task Get_CancelledItem_OnlySlotsStillHeldAreBooked()
    {
        // Quá hạn nhận sân: ô đã bắt đầu giữ nguyên, ô chưa bắt đầu được mở lại (BR-012)
        var item = (await BookAsync(new CourtSelection(4, [14, 15]))).Items.Single().Id;
        await using (var db = _fx.CreateContext())
        {
            await db.Database.ExecuteSqlAsync($"UPDATE booking_court_item SET item_status = 'NO_SHOW_CANCELLED', cancelled_at = now() WHERE id = {item}");
            await db.Database.ExecuteSqlAsync($"UPDATE booking_slot SET is_active_slot = false WHERE booking_court_item_id = {item} AND slot_hour = 15");
        }

        var courts = (await GetGridAsync()).GetProperty("courts").EnumerateArray().ToList();

        var held = Slot(courts, 4, 14);
        Assert.Equal("BOOKED", held.GetProperty("status").GetString());
        Assert.Equal("NO_SHOW_CANCELLED", held.GetProperty("booking").GetProperty("itemStatus").GetString());
        Assert.Equal(0, held.GetProperty("booking").GetProperty("remainingAmount").GetInt32());
        Assert.Equal("AVAILABLE", Slot(courts, 4, 15).GetProperty("status").GetString());
    }

    [Fact]
    public async Task Get_CustomerToken_Returns403()
        => await AssertProblemAsync(await _factory.CreateClientAs(Guid.NewGuid(), "CUSTOMER").GetAsync("/api/owner/schedule"),
            HttpStatusCode.Forbidden, ErrorCodes.Forbidden);

    [Fact]
    public async Task Get_InvalidDate_Returns400()
        => await AssertProblemAsync(await OwnerClient().GetAsync("/api/owner/schedule?date=30-02-2027"),
            HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);

    private HttpClient OwnerClient() => _factory.CreateClientAs(Guid.NewGuid(), "OWNER");

    private async Task<JsonElement> GetGridAsync()
    {
        var res = await OwnerClient().GetAsync($"/api/owner/schedule?date={_playDate:yyyy-MM-dd}");
        var text = await res.Content.ReadAsStringAsync();
        Assert.True(res.IsSuccessStatusCode, text);
        return JsonDocument.Parse(text).RootElement;
    }

    private static JsonElement Slot(List<JsonElement> courts, int courtId, int hour)
        => courts.Single(c => c.GetProperty("courtId").GetInt32() == courtId).GetProperty("slots").EnumerateArray()
            .Single(s => s.GetProperty("slotHour").GetInt32() == hour);

    private static async Task AssertProblemAsync(HttpResponseMessage res, HttpStatusCode status, string code)
    {
        Assert.Equal(status, res.StatusCode);
        using var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        Assert.Equal(code, body.RootElement.GetProperty("code").GetString());
    }

    private async Task<BookingOrder> BookAsync(params CourtSelection[] selections)
    {
        var id = Guid.NewGuid();
        await using (var db = _fx.CreateContext())
        {
            var email = $"{id:N}@test.local";
            db.Users.Add(new AppUser
            {
                Id = id, UserName = email, NormalizedUserName = email.ToUpperInvariant(),
                Email = email, NormalizedEmail = email.ToUpperInvariant(),
                PhoneNumber = $"07{Random.Shared.Next(100_000_000):D8}",
            });
            db.UserProfiles.Add(new User(id, "Khách điều phối", DateTimeOffset.UtcNow));
            await db.SaveChangesAsync();
        }
        await using var scope = _factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<BookOnlineUseCase>().CreateAsync(
            id, _playDate, selections, payInFull: false, $"QR-{Guid.NewGuid():N}", _clock.Now);
    }
}
