using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Application.Exceptions;
using SportHub.Application.Features.Uc04BookOnline;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Infrastructure.Identity;
using SportHub.Infrastructure.Persistence;

namespace SportHub.Tests.Integration;

/// <summary>UC-04 chạy trên PostgreSQL thật: khóa ô, đồng thời, chứng từ và API kiểm tra đơn.</summary>
[Collection(PostgresCollection.Name)]
public class BookOnlineTests : IAsyncLifetime
{
    private static int _dayOffset = 30;
    private static int _phone = 20_000_000;

    private readonly PostgresFixture _fx;
    private readonly ApiFactory _factory;
    private readonly TestClock _clock;

    // Mỗi test một ngày chơi riêng để không giẫm ô của nhau
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public BookOnlineTests(PostgresFixture fx)
    {
        _fx = fx;
        _clock = new TestClock { Now = VietnamTime.SlotStart(_playDate, 7) };
        _factory = new ApiFactory(fx.ConnectionString, _clock);
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task CreateAsync_Deposit_SavesOrderSlotsCodeAndOnePayment()
    {
        var user = await AddCustomerAsync();

        var id = (await BookAsync(user, new CourtSelection(1, [18, 19]), new CourtSelection(2, [18]))).Id;

        await using var db = _fx.CreateContext();
        var order = await db.BookingOrders.Include(o => o.Items).ThenInclude(i => i.Slots).SingleAsync(o => o.Id == id);
        Assert.Equal(user, order.UserId);
        Assert.Matches("^0[0-9]{5}$", order.CheckInCode);
        Assert.True(order.IsCodeActive);
        Assert.StartsWith(id.ToString("N"), order.QrPayload);
        Assert.All(order.Items, i => Assert.Equal(ItemStatus.Confirmed, i.ItemStatus));
        Assert.Equal(3, order.Items.SelectMany(i => i.Slots).Count(s => s.IsActiveSlot));
        Assert.Equal(288_000, order.ActiveRemainingAmount);

        var payment = await db.PaymentTransactions.SingleAsync(p => p.BookingOrderId == id);
        Assert.Equal((TransactionType.DepositPay, 72_000), (payment.TxType, payment.Amount));
        Assert.StartsWith("QR-", payment.QrReference);
    }

    [Fact]
    public async Task CreateAsync_SameSlotAtSameTime_ExactlyOneWinsAndOnlyWinnerPays()
    {
        var users = await AddCustomersAsync(8);

        var results = await Task.WhenAll(users.Select(u => TryBookAsync(u, new CourtSelection(3, [18, 19]))));

        Assert.Single(results, code => code is null);
        Assert.Equal(7, results.Count(code => code == ErrorCodes.ConcurrentBookingConflict));
        await using var db = _fx.CreateContext();
        var orders = await db.BookingOrders.Where(o => o.PlayDate == _playDate).Select(o => o.Id).ToListAsync();
        Assert.Single(orders);
        Assert.Equal(1, await db.PaymentTransactions.CountAsync(p => orders.Contains(p.BookingOrderId!.Value)));
    }

    [Fact]
    public async Task CreateAsync_OverlappingMultiCourtOrders_DoNotDeadlock()
    {
        // Không khóa sân theo thứ tự cố định thì các đơn này chờ chéo nhau và PostgreSQL báo deadlock
        var users = await AddCustomersAsync(6);
        for (var hour = 9; hour <= 18; hour += 3)
        {
            var courts = Enumerable.Range(1, 6).Select(c => new CourtSelection(c, [hour])).ToArray();

            var results = await Task.WhenAll(users.Select((u, i) =>
                TryBookAsync(u, i % 2 == 0 ? courts : courts.Reverse().ToArray())));

            Assert.Single(results, code => code is null);
            Assert.Equal(5, results.Count(code => code == ErrorCodes.ConcurrentBookingConflict));
        }
    }

    [Fact]
    public async Task CreateAsync_FreeUserTwoTabsLeavingGap_OneIsRejected()
    {
        var user = await AddCustomerAsync();

        var results = await Task.WhenAll(
            TryBookAsync(user, new CourtSelection(4, [14])),
            TryBookAsync(user, new CourtSelection(4, [16])));

        Assert.Single(results, code => code is null);
        Assert.Single(results, code => code == ErrorCodes.FreeTierGap);
    }

    [Fact]
    public async Task CommitAsync_CheckInCodeAlreadyActive_ThrowsCheckInCodeTaken()
    {
        var user = await AddCustomerAsync();
        var code = (await BookAsync(user, new CourtSelection(1, [9]))).CheckInCode;
        await using var db = _fx.CreateContext();
        var config = await db.SystemPricingConfigs.AsNoTracking().SingleAsync();
        var duplicate = BookingOrder.Create(user, _playDate, MembershipTier.Pro,
            [new CourtSelection(1, [15])], [], config, _clock.Now);
        duplicate.ConfirmPayment(payInFull: true, code, "qr");
        db.BookingOrders.Add(duplicate);

        await Assert.ThrowsAsync<CheckInCodeTakenException>(() => new UnitOfWork(db).CommitAsync());
    }

    [Fact]
    public async Task Validate_FreeSlots_ReturnsQuoteWithoutLocking()
    {
        var user = await AddCustomerAsync();

        var res = await ValidateAsync(user, (1, [18, 19]), (2, [18, 19]), (3, [18, 19]));

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        using var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        Assert.Equal("FREE", body.RootElement.GetProperty("appliedTier").GetString());
        Assert.Equal(720_000, body.RootElement.GetProperty("totalAmount").GetInt32());
        Assert.Equal(144_000, body.RootElement.GetProperty("depositAmount").GetInt32());
        Assert.Equal(240_000, body.RootElement.GetProperty("items")[0].GetProperty("subtotal").GetInt32());
        await using var db = _fx.CreateContext();
        Assert.False(await db.BookingSlots.AnyAsync(s => s.PlayDate == _playDate)); // BR-007
    }

    [Fact]
    public async Task Validate_SlotTakenByOther_Returns409SlotJustTaken()
    {
        await BookAsync(await AddCustomerAsync(), new CourtSelection(5, [18]));

        await AssertProblemAsync(await ValidateAsync(await AddCustomerAsync(), (5, [17, 18])),
            HttpStatusCode.Conflict, ErrorCodes.SlotJustTaken);
    }

    [Fact]
    public async Task Validate_UnknownCourt_Returns400()
        => await AssertProblemAsync(await ValidateAsync(await AddCustomerAsync(), (99, [18])),
            HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);

    [Fact]
    public async Task Validate_PlayDateBeyondSevenDaysInclusive_Returns422BookingDateOutOfRange()
    {
        var user = await AddCustomerAsync();
        var res = await ClientFor(user, "CUSTOMER").PostAsJsonAsync("/api/bookings/validate",
            new { playDate = _playDate.AddDays(7), items = new[] { new { courtId = 1, slotHours = new[] { 18 } } } });

        await AssertProblemAsync(res, HttpStatusCode.UnprocessableEntity, ErrorCodes.BookingDateOutOfRange);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{"playDate":"2027-01-10","items":[]}""")]
    [InlineData("""{"playDate":"2027-01-10","items":[null]}""")]
    [InlineData("""{"playDate":"2027-01-10","items":[{"courtId":1}]}""")]
    [InlineData("""{"playDate":"10/01/2027","items":[{"courtId":1,"slotHours":[18]}]}""")]
    public async Task Validate_MalformedBody_Returns400(string json)
    {
        var client = ClientFor(await AddCustomerAsync(), "CUSTOMER");

        var res = await client.PostAsync("/api/bookings/validate", new StringContent(json, Encoding.UTF8, "application/json"));

        await AssertProblemAsync(res, HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);
    }

    [Fact]
    public async Task Validate_OwnerToken_Returns403()
        => await AssertProblemAsync(
            await ClientFor(Guid.NewGuid(), "OWNER").PostAsJsonAsync("/api/bookings/validate", new { }),
            HttpStatusCode.Forbidden, ErrorCodes.Forbidden);

    private Task<HttpResponseMessage> ValidateAsync(Guid user, params (int CourtId, int[] SlotHours)[] items)
        => ClientFor(user, "CUSTOMER").PostAsJsonAsync("/api/bookings/validate",
            new { playDate = _playDate, items = items.Select(i => new { courtId = i.CourtId, slotHours = i.SlotHours }) });

    private static async Task AssertProblemAsync(HttpResponseMessage res, HttpStatusCode status, string code)
    {
        Assert.Equal(status, res.StatusCode);
        using var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        Assert.Equal(code, body.RootElement.GetProperty("code").GetString());
    }

    private async Task<BookingOrder> BookAsync(Guid user, params CourtSelection[] courts)
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<BookOnlineUseCase>()
            .CreateAsync(user, _playDate, courts, payInFull: false, $"QR-{Guid.NewGuid():N}", _clock.Now);
    }

    /// <summary>Trả null khi đặt được, ngược lại trả mã lỗi nghiệp vụ. Lỗi khác vẫn ném ra để test đỏ.</summary>
    private async Task<string?> TryBookAsync(Guid user, params CourtSelection[] courts)
    {
        try
        {
            await BookAsync(user, courts);
            return null;
        }
        catch (DomainException ex)
        {
            return ex.Code;
        }
    }

    private async Task<Guid> AddCustomerAsync() => (await AddCustomersAsync(1))[0];

    private async Task<Guid[]> AddCustomersAsync(int count)
    {
        await using var db = _fx.CreateContext();
        var ids = Enumerable.Range(0, count).Select(_ => Guid.NewGuid()).ToArray();
        foreach (var id in ids)
        {
            var email = $"{id:N}@test.local";
            db.Users.Add(new AppUser
            {
                Id = id, UserName = email, NormalizedUserName = email.ToUpperInvariant(),
                Email = email, NormalizedEmail = email.ToUpperInvariant(),
                PhoneNumber = $"09{Interlocked.Increment(ref _phone)}",
            });
            db.UserProfiles.Add(new User(id, "Khách test", DateTimeOffset.UtcNow));
        }
        await db.SaveChangesAsync();
        return ids;
    }

    private HttpClient ClientFor(Guid user, string role)
    {
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = "SportHub", Audience = "SportHub.Web", Expires = DateTime.UtcNow.AddMinutes(5),
            Subject = new ClaimsIdentity([new Claim("sub", user.ToString()), new Claim("role", role)]),
            SigningCredentials = new(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(ApiFactory.TestJwtKey)),
                SecurityAlgorithms.HmacSha256),
        });
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }
}
