using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Infrastructure.Identity;

namespace SportHub.Tests.Integration;

/// <summary>UC-05 qua HTTP trên PostgreSQL thật: tạo QR, xác nhận, bấm lặp, tranh ô, bảo trì.</summary>
[Collection(PostgresCollection.Name)]
public class BookingPaymentTests : IAsyncLifetime
{
    private static int _dayOffset = 200;
    private static int _phone = 50_000_000;

    private readonly PostgresFixture _fx;
    private readonly ApiFactory _factory;
    private readonly TestClock _clock;
    private readonly DateOnly _playDate =
        VietnamTime.DateOf(DateTimeOffset.UtcNow).AddDays(Interlocked.Increment(ref _dayOffset));

    public BookingPaymentTests(PostgresFixture fx)
    {
        _fx = fx;
        _clock = new TestClock { Now = VietnamTime.SlotStart(_playDate, 7) };
        _factory = new ApiFactory(fx.ConnectionString, _clock);
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Theory]
    [InlineData(false, 48_000, 192_000, TransactionType.DepositPay)]
    [InlineData(true, 240_000, 0, TransactionType.FullPay)]
    public async Task QrThenConfirm_ChargesShownAmountAndIssuesCode(
        bool payInFull, int amount, int remaining, TransactionType txType)
    {
        var client = await CustomerAsync();

        var qr = await ReadAsync(await CreateQrAsync(client, payInFull, 1, 18, 19));

        var reference = qr.GetProperty("qrReference").GetString()!;
        Assert.Equal(amount, qr.GetProperty("amount").GetInt32());
        Assert.Equal(240_000, qr.GetProperty("totalAmount").GetInt32());
        Assert.Contains(reference, qr.GetProperty("qrContent").GetString());
        Assert.Equal((0, 0), await CountAsync()); // mở QR chưa khóa sân, chưa lưu gì (BR-007)

        var receipt = await ReadAsync(await ConfirmAsync(client, reference, payInFull, 1, 18, 19));

        Assert.Matches("^1[0-9]{5}$", receipt.GetProperty("checkInCode").GetString());
        Assert.False(string.IsNullOrEmpty(receipt.GetProperty("qrPayload").GetString()));
        Assert.Equal(amount, receipt.GetProperty("paidAmount").GetInt32());
        Assert.Equal(remaining, receipt.GetProperty("remainingAmount").GetInt32());
        await using var db = _fx.CreateContext();
        var orderId = receipt.GetProperty("orderId").GetGuid();
        var payment = await db.PaymentTransactions.SingleAsync(p => p.BookingOrderId == orderId);
        Assert.Equal((txType, amount, reference), (payment.TxType, payment.Amount, payment.QrReference));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)] // Gói Pro không khóa tài khoản, chỉ khóa sân
    public async Task Confirm_SameQrTwiceAtOnce_CreatesOneOrderAndReturnsSameCode(bool pro)
    {
        var client = await CustomerAsync(pro);
        var reference = await NewReferenceAsync(client, 2, 18);

        var responses = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => ConfirmAsync(client, reference, false, 2, 18)));

        var codes = new List<string?>();
        foreach (var res in responses)
            codes.Add((await ReadAsync(res)).GetProperty("checkInCode").GetString());
        Assert.Single(codes.Distinct());
        Assert.Equal((1, 1), await CountAsync());
    }

    [Fact]
    public async Task Confirm_TwoCustomersSameSlot_LoserGets409AndIsNotCharged()
    {
        var clients = new[] { await CustomerAsync(), await CustomerAsync() };
        var references = new[] { await NewReferenceAsync(clients[0], 3, 18), await NewReferenceAsync(clients[1], 3, 18) };

        var responses = await Task.WhenAll(clients.Zip(references, (c, r) => ConfirmAsync(c, r, false, 3, 18)));

        Assert.Single(responses, r => r.IsSuccessStatusCode);
        await AssertProblemAsync(responses.Single(r => !r.IsSuccessStatusCode),
            HttpStatusCode.Conflict, ErrorCodes.ConcurrentBookingConflict);
        Assert.Equal((1, 1), await CountAsync());
    }

    [Fact]
    public async Task Confirm_ReferenceOfAnotherCustomer_DoesNotRevealTheirOrder()
    {
        var owner = await CustomerAsync();
        var reference = await NewReferenceAsync(owner, 4, 18);
        await ReadAsync(await ConfirmAsync(owner, reference, false, 4, 18));

        await AssertProblemAsync(await ConfirmAsync(await CustomerAsync(), reference, false, 4, 18),
            HttpStatusCode.Conflict, ErrorCodes.ConcurrentBookingConflict);
    }

    [Fact]
    public async Task UnderMaintenance_BlocksNewBookingsButStillReturnsPaidOrder()
    {
        var client = await CustomerAsync();
        var paid = await NewReferenceAsync(client, 5, 18);
        await ReadAsync(await ConfirmAsync(client, paid, false, 5, 18));
        var pending = await NewReferenceAsync(client, 6, 18);

        await SqlAsync("UPDATE system_pricing_config SET is_under_maintenance = true");
        try
        {
            var validate = await client.PostAsJsonAsync("/api/bookings/validate", Body(false, 6, 18));
            await AssertProblemAsync(validate, HttpStatusCode.ServiceUnavailable, ErrorCodes.UnderMaintenance);
            await AssertProblemAsync(await CreateQrAsync(client, false, 6, 18),
                HttpStatusCode.ServiceUnavailable, ErrorCodes.UnderMaintenance);
            await AssertProblemAsync(await ConfirmAsync(client, pending, false, 6, 18),
                HttpStatusCode.ServiceUnavailable, ErrorCodes.UnderMaintenance);
            Assert.Equal(HttpStatusCode.OK, (await ConfirmAsync(client, paid, false, 5, 18)).StatusCode);
        }
        finally
        {
            await SqlAsync("UPDATE system_pricing_config SET is_under_maintenance = false");
        }
        Assert.Equal((1, 1), await CountAsync());
    }

    [Fact]
    public async Task Confirm_ConfigChangedAfterQr_Returns409QrOutdated()
    {
        var client = await CustomerAsync();
        var old = await NewReferenceAsync(client, 1, 10);
        var updatedAt = _clock.Now.AddSeconds(1);
        await using (var db = _fx.CreateContext())
            await db.Database.ExecuteSqlAsync($"UPDATE system_pricing_config SET updated_at = {updatedAt}");
        _clock.Now = updatedAt.AddSeconds(1);
        try
        {
            await AssertProblemAsync(await ConfirmAsync(client, old, false, 1, 10),
                HttpStatusCode.Conflict, ErrorCodes.QrOutdated);
            Assert.Equal((0, 0), await CountAsync());
            Assert.Equal(HttpStatusCode.OK,
                (await ConfirmAsync(client, await NewReferenceAsync(client, 1, 10), false, 1, 10)).StatusCode);
        }
        finally
        {
            await using var db = _fx.CreateContext();
            await db.Database.ExecuteSqlAsync($"UPDATE system_pricing_config SET updated_at = {DateTimeOffset.UnixEpoch}");
        }
    }

    [Fact]
    public async Task Confirm_InvalidReference_Returns400()
    {
        var client = await CustomerAsync();

        foreach (var reference in new[] { "abc", new string('9', 300), "SPORTHUB-BOOK-99999999999999999999-ABCDEF12" })
            await AssertProblemAsync(await ConfirmAsync(client, reference, false, 1, 12),
                HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);
    }

    [Fact]
    public async Task CreateQr_MissingPaymentChoice_Returns400()
    {
        var body = new { playDate = _playDate, items = new[] { new { courtId = 1, slotHours = new[] { 12 } } } };

        await AssertProblemAsync(await (await CustomerAsync()).PostAsJsonAsync("/api/payments/booking/qr", body),
            HttpStatusCode.BadRequest, ErrorCodes.InvalidInput);
    }

    [Fact]
    public async Task CreateQr_OwnerToken_Returns403()
        => await AssertProblemAsync(await CreateQrAsync(ClientFor(Guid.NewGuid(), "OWNER"), false, 1, 12),
            HttpStatusCode.Forbidden, ErrorCodes.Forbidden);

    private object Body(bool payInFull, int courtId, params int[] slotHours)
        => new { playDate = _playDate, payInFull, items = new[] { new { courtId, slotHours } } };

    private Task<HttpResponseMessage> CreateQrAsync(HttpClient client, bool payInFull, int courtId, params int[] hours)
        => client.PostAsJsonAsync("/api/payments/booking/qr", Body(payInFull, courtId, hours));

    private Task<HttpResponseMessage> ConfirmAsync(
        HttpClient client, string reference, bool payInFull, int courtId, params int[] hours)
        => client.PostAsJsonAsync($"/api/payments/booking/qr/{reference}/confirm", Body(payInFull, courtId, hours));

    private async Task<string> NewReferenceAsync(HttpClient client, int courtId, params int[] hours)
        => (await ReadAsync(await CreateQrAsync(client, false, courtId, hours))).GetProperty("qrReference").GetString()!;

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

    /// <summary>Số đơn và số chứng từ của ngày chơi trong test này.</summary>
    private async Task<(int Orders, int Payments)> CountAsync()
    {
        await using var db = _fx.CreateContext();
        var orders = await db.BookingOrders.Where(o => o.PlayDate == _playDate).Select(o => o.Id).ToListAsync();
        return (orders.Count, await db.PaymentTransactions.CountAsync(p => orders.Contains(p.BookingOrderId!.Value)));
    }

    private async Task SqlAsync(string sql)
    {
        await using var db = _fx.CreateContext();
        await db.Database.ExecuteSqlRawAsync(sql);
    }

    private async Task<HttpClient> CustomerAsync(bool pro = false)
    {
        await using var db = _fx.CreateContext();
        var id = Guid.NewGuid();
        var email = $"{id:N}@test.local";
        db.Users.Add(new AppUser
        {
            Id = id, UserName = email, NormalizedUserName = email.ToUpperInvariant(),
            Email = email, NormalizedEmail = email.ToUpperInvariant(),
            PhoneNumber = $"09{Interlocked.Increment(ref _phone)}",
        });
        db.UserProfiles.Add(new User(id, "Khách test", DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();
        if (pro)
            await db.Database.ExecuteSqlAsync(
                $"UPDATE users SET pro_expires_at = {DateTimeOffset.UtcNow.AddYears(2)} WHERE id = {id}");
        return ClientFor(id, "CUSTOMER");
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
