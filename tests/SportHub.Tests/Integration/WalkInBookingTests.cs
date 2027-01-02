using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc04BookOnline;
using SportHub.Application.Features.Uc10WalkInBooking;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Infrastructure.Identity;

namespace SportHub.Tests.Integration;

/// <summary>UC-10 trên PostgreSQL thật: tạo đơn quầy, giá Pro theo số điện thoại, tranh ô với online.</summary>
[Collection(PostgresCollection.Name)]
public class WalkInBookingTests : IAsyncLifetime
{
    private static int _dayOffset = 500;
    private static int _phone = 60_000_000;

    private readonly PostgresFixture _fx;
    private readonly ApiFactory _factory;
    private readonly TestClock _clock;
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public WalkInBookingTests(PostgresFixture fx)
    {
        _fx = fx;
        _clock = new TestClock { Now = VietnamTime.SlotStart(_playDate, 7) };
        _factory = new ApiFactory(fx.ConnectionString, _clock);
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Theory]
    [InlineData(false, 72_000, 288_000, TransactionType.DepositPay)]
    [InlineData(true, 360_000, 0, TransactionType.FullPay)]
    public async Task Create_TwoCourts_SavesOrderPaymentAndShowsNameOnSchedule(
        bool payInFull, int paid, int remaining, TransactionType txType)
    {
        var receipt = await ReadAsync(await CreateAsync("  Anh Ba  ", "+84 912.345.678", payInFull, (1, [18, 19]), (2, [18])));

        Assert.Matches("^0[0-9]{5}$", receipt.GetProperty("checkInCode").GetString());
        Assert.Equal("FREE", receipt.GetProperty("appliedTier").GetString());
        Assert.Equal((360_000, paid, remaining), (Int(receipt, "totalAmount"), Int(receipt, "paidAmount"), Int(receipt, "remainingAmount")));
        Assert.All(receipt.GetProperty("items").EnumerateArray(), i => Assert.Equal("CONFIRMED", i.GetProperty("itemStatus").GetString()));

        await using var db = _fx.CreateContext();
        var id = receipt.GetProperty("orderId").GetGuid();
        var order = await db.BookingOrders.SingleAsync(o => o.Id == id);
        Assert.Equal((null, "Anh Ba", "0912345678", BookingChannel.WalkIn),
            (order.UserId, order.WalkInName, order.WalkInPhone, order.BookingChannel));
        var payment = await db.PaymentTransactions.SingleAsync(p => p.BookingOrderId == id);
        Assert.Equal((txType, paid, null), (payment.TxType, payment.Amount, payment.QrReference));

        var grid = await ReadAsync(await OwnerClient().GetAsync($"/api/owner/schedule?date={_playDate:yyyy-MM-dd}"));
        var booking = grid.GetProperty("courts")[0].GetProperty("slots").EnumerateArray()
            .Single(s => Int(s, "slotHour") == 18).GetProperty("booking");
        Assert.Equal("Anh Ba", booking.GetProperty("customerName").GetString());
    }

    [Theory]
    [InlineData(1, "PRO", 50_000)]
    [InlineData(-1, "FREE", 80_000)] // Gói Pro hết hạn trước ngày chơi
    public async Task Create_PhoneOfProCustomer_PriceFollowsExpiryOnPlayDate(int daysAfterPlayDate, string tier, int total)
    {
        var (_, phone) = await AddCustomerAsync(VietnamTime.SlotStart(_playDate, 12).AddDays(daysAfterPlayDate));

        var receipt = await ReadAsync(await CreateAsync(null, phone, false, (1, [10])));

        Assert.Equal(tier, receipt.GetProperty("appliedTier").GetString());
        Assert.Equal(total, Int(receipt, "totalAmount"));
    }

    [Fact]
    public async Task Create_SlotAlreadyBooked_Returns409SlotJustTaken()
    {
        await ReadAsync(await CreateAsync(null, null, false, (3, [18])));

        await AssertProblemAsync(await CreateAsync(null, null, false, (3, [17, 18])), HttpStatusCode.Conflict, ErrorCodes.SlotJustTaken);
        Assert.Equal((1, 1), await CountAsync());
    }

    [Fact]
    public async Task Create_CounterAndOnlineAtOnce_ExactlyOneWins()
    {
        var (user, _) = await AddCustomerAsync(null);
        var online = Enumerable.Range(0, 4).Select(_ => OnlineSucceedsAsync(user));
        var counter = Enumerable.Range(0, 4).Select(async _ => (await CreateAsync(null, null, false, (4, [18]))).IsSuccessStatusCode);

        var results = await Task.WhenAll(online.Concat(counter));

        Assert.Single(results, ok => ok);
        Assert.Equal((1, 1), await CountAsync());
    }

    [Fact]
    public async Task Create_OngoingSlot_IsSavedAsCheckedIn()
    {
        // 14:20, ô 14:00 đang diễn ra (D-01)
        var now = VietnamTime.SlotStart(_playDate, 14).AddMinutes(20);
        await using var factory = _factory.WithWebHostBuilder(b => b.ConfigureTestServices(
            s => s.AddSingleton(Mock.Of<IClock>(c => c.Now == now))));
        await using var scope = factory.Services.CreateAsyncScope();

        var receipt = await scope.ServiceProvider.GetRequiredService<WalkInBookingUseCase>()
            .CreateAsync(null, null, _playDate, [new CourtSelection(5, [14])], payInFull: true);

        await using var db = _fx.CreateContext();
        var item = await db.BookingCourtItems.SingleAsync(i => i.BookingOrderId == receipt.OrderId);
        Assert.Equal((ItemStatus.CheckedIn, now), (item.ItemStatus, item.CheckedInAt));
    }

    [Fact]
    public async Task Create_UnderMaintenance_StillWorks()
    {
        await using var db = _fx.CreateContext();
        await db.Database.ExecuteSqlRawAsync("UPDATE system_pricing_config SET is_under_maintenance = true");
        try
        {
            await ReadAsync(await CreateAsync(null, null, false, (6, [18])));
        }
        finally
        {
            await db.Database.ExecuteSqlRawAsync("UPDATE system_pricing_config SET is_under_maintenance = false");
        }
    }

    [Theory]
    [InlineData("12345", 1)]
    [InlineData(null, 99)]
    public async Task Create_InvalidPhoneOrCourt_Returns400(string? phone, int courtId)
        => await AssertProblemAsync(await CreateAsync(null, phone, false, (courtId, [18])),
            HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);

    [Fact]
    public async Task Create_EmptyBody_Returns400()
        => await AssertProblemAsync(await OwnerClient().PostAsJsonAsync("/api/owner/walk-in-bookings", new { }),
            HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);

    [Fact]
    public async Task Create_CustomerToken_Returns403()
        => await AssertProblemAsync(
            await _factory.CreateClientAs(Guid.NewGuid(), "CUSTOMER").PostAsJsonAsync("/api/owner/walk-in-bookings", new { }),
            HttpStatusCode.Forbidden, ErrorCodes.Forbidden);

    private HttpClient OwnerClient() => _factory.CreateClientAs(_fx.TestOwnerId, "OWNER");

    private Task<HttpResponseMessage> CreateAsync(
        string? name, string? phone, bool payInFull, params (int CourtId, int[] SlotHours)[] items)
        => OwnerClient().PostAsJsonAsync("/api/owner/walk-in-bookings", new
        {
            walkInName = name, walkInPhone = phone, playDate = _playDate, payInFull,
            items = items.Select(i => new { courtId = i.CourtId, slotHours = i.SlotHours }),
        });

    private async Task<bool> OnlineSucceedsAsync(Guid user)
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        try
        {
            await scope.ServiceProvider.GetRequiredService<BookOnlineUseCase>().CreateAsync(user, _playDate,
                [new CourtSelection(4, [18])], payInFull: false, $"QR-{Guid.NewGuid():N}", _clock.Now);
            return true;
        }
        catch (DomainException ex) when (ex.Code == ErrorCodes.ConcurrentBookingConflict)
        {
            return false;
        }
    }

    private async Task<(Guid Id, string Phone)> AddCustomerAsync(DateTimeOffset? proExpiresAt)
    {
        await using var db = _fx.CreateContext();
        var id = Guid.NewGuid();
        var email = $"{id:N}@test.local";
        var phone = $"08{Interlocked.Increment(ref _phone)}";
        db.Users.Add(new AppUser
        {
            Id = id, UserName = email, NormalizedUserName = email.ToUpperInvariant(),
            Email = email, NormalizedEmail = email.ToUpperInvariant(), PhoneNumber = phone,
        });
        db.UserProfiles.Add(new User(id, "Khách test", DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();
        await db.Database.ExecuteSqlAsync($"UPDATE users SET pro_expires_at = {proExpiresAt} WHERE id = {id}");
        return (id, phone);
    }

    private async Task<(int Orders, int Payments)> CountAsync()
    {
        await using var db = _fx.CreateContext();
        var orders = await db.BookingOrders.Where(o => o.PlayDate == _playDate).Select(o => o.Id).ToListAsync();
        return (orders.Count, await db.PaymentTransactions.CountAsync(p => orders.Contains(p.BookingOrderId!.Value)));
    }

    private static int Int(JsonElement json, string name) => json.GetProperty(name).GetInt32();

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
