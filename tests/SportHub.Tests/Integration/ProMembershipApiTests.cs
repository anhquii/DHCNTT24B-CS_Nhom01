using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Api.Features.Uc06ProMembership;
using SportHub.Application.Features.Uc06ProMembership;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Infrastructure.Identity;

namespace SportHub.Tests.Integration;

/// <summary>Kiểm tích hợp UC-06: tạo QR chưa nâng hạng, xác nhận ghi MembershipOrder + PaymentTransaction + AuditLog.</summary>
[Collection(PostgresCollection.Name)]
public class ProMembershipApiTests : IAsyncLifetime
{
    private readonly PostgresFixture _fx;
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public ProMembershipApiTests(PostgresFixture fx)
    {
        _fx = fx;
        _factory = new ApiFactory(fx.ConnectionString);
    }

    public Task InitializeAsync()
    {
        _client = _factory.CreateClient();
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task CreateQr_DoesNotUpgrade_ConfirmUpgradesAndWritesOrderTransactionAndAuditLog()
    {
        var userId = Guid.NewGuid();
        var phone = "0987654321";
        var email = $"pro-{userId:N}@sporthub.vn";
        await using (var db = _fx.CreateContext())
        {
            db.Users.Add(new AppUser
            {
                Id = userId,
                UserName = phone,
                NormalizedUserName = phone,
                PhoneNumber = phone,
                Email = email,
                NormalizedEmail = email.ToUpperInvariant(),
            });
            db.UserProfiles.Add(new User(userId, "Khách Mua Pro", DateTimeOffset.UtcNow));
            await db.SaveChangesAsync();
        }

        var token = SignToken(userId, "CUSTOMER");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        // 1. Tạo QR: chưa nâng hạng (FR-008)
        var qrRes = await _client.PostAsync("/api/membership/pro/qr", null);
        Assert.Equal(HttpStatusCode.OK, qrRes.StatusCode);
        var qr = await qrRes.Content.ReadFromJsonAsync<ProQrDto>();
        Assert.NotNull(qr);
        Assert.Equal(199_000, qr!.Amount);

        var statusBefore = await _client.GetFromJsonAsync<ProStatusDto>("/api/membership/pro");
        Assert.Equal("FREE", statusBefore!.CurrentTier);
        Assert.Null(statusBefore.ProExpiresAt);

        // 2. Xác nhận thanh toán lần 1 (mua mới +30 ngày)
        var confirm1Res = await _client.PostAsJsonAsync("/api/membership/pro/confirm",
            new ConfirmProPaymentRequest(qr.QrReference));
        Assert.Equal(HttpStatusCode.OK, confirm1Res.StatusCode);
        var receipt1 = await confirm1Res.Content.ReadFromJsonAsync<ProPurchaseReceiptDto>();
        Assert.NotNull(receipt1);
        Assert.Null(receipt1!.PreviousExpiresAt);
        Assert.Equal(199_000, receipt1.AmountPaid);

        // Kiểm DB: MembershipOrder + PaymentTransaction(PRO_PURCHASE) + AuditLog
        await using (var db = _fx.CreateContext())
        {
            var order = await db.MembershipOrders.SingleAsync(o => o.Id == receipt1.MembershipOrderId);
            Assert.Equal(userId, order.UserId);

            var tx = await db.PaymentTransactions.SingleAsync(t => t.Id == receipt1.TransactionId);
            Assert.Equal(TransactionType.ProPurchase, tx.TxType);
            Assert.Equal(receipt1.MembershipOrderId, tx.MembershipOrderId);
            Assert.Equal(qr.QrReference, tx.QrReference);

            var audit = await db.AuditLogs.SingleAsync(a => a.EntityId == receipt1.MembershipOrderId.ToString());
            Assert.Equal(userId, audit.ActorUserId);
            Assert.Equal("membership_order", audit.EntityName);
        }

        // 2b. Bấm xác nhận lại cùng QrReference (idempotent) -> trả biên lai cũ, không thu 199.000đ lần 2
        var dupConfirmRes = await _client.PostAsJsonAsync("/api/membership/pro/confirm",
            new ConfirmProPaymentRequest(qr.QrReference));
        Assert.Equal(HttpStatusCode.OK, dupConfirmRes.StatusCode);
        var dupReceipt = await dupConfirmRes.Content.ReadFromJsonAsync<ProPurchaseReceiptDto>();
        Assert.NotNull(dupReceipt);
        Assert.Equal(receipt1.MembershipOrderId, dupReceipt!.MembershipOrderId);
        Assert.Equal(receipt1.TransactionId, dupReceipt.TransactionId);
        Assert.Equal(receipt1.NewExpiresAt, dupReceipt.NewExpiresAt, TimeSpan.FromMilliseconds(1));

        // 2c. QrReference vượt quá 64 ký tự -> 400 E-SportHub-018
        var tooLongRes = await _client.PostAsJsonAsync("/api/membership/pro/confirm",
            new ConfirmProPaymentRequest(new string('A', 65)));
        Assert.Equal(HttpStatusCode.BadRequest, tooLongRes.StatusCode);
        using (var doc = JsonDocument.Parse(await tooLongRes.Content.ReadAsStringAsync()))
            Assert.Equal(ErrorCodes.InvalidInput, doc.RootElement.GetProperty("code").GetString());

        // 3. Gia hạn khi còn hạn -> cộng dồn thêm 30 ngày (BR-005)
        var confirm2Res = await _client.PostAsJsonAsync("/api/membership/pro/confirm",
            new ConfirmProPaymentRequest("SPORTHUB-PRO-RENEW-01"));
        Assert.Equal(HttpStatusCode.OK, confirm2Res.StatusCode);
        var receipt2 = await confirm2Res.Content.ReadFromJsonAsync<ProPurchaseReceiptDto>();
        Assert.NotNull(receipt2?.PreviousExpiresAt);
        Assert.Equal(receipt1.NewExpiresAt, receipt2!.PreviousExpiresAt!.Value, TimeSpan.FromMilliseconds(1));
        Assert.Equal(receipt1.NewExpiresAt.AddDays(30), receipt2.NewExpiresAt, TimeSpan.FromMilliseconds(1));
    }

    [Fact]
    public async Task OwnerRole_CallingCustomerProEndpoint_Returns403Forbidden()
    {
        var token = SignToken(Guid.NewGuid(), "OWNER");
        using var req = new HttpRequestMessage(HttpMethod.Get, "/api/membership/pro");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
        using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Forbidden, doc.RootElement.GetProperty("code").GetString());
    }

    private static string SignToken(Guid userId, string role)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(ApiFactory.TestJwtKey));
        var now = DateTime.UtcNow;
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = "SportHub",
            Audience = "SportHub.Web",
            NotBefore = now,
            IssuedAt = now,
            Expires = now.AddMinutes(15),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256),
            Claims = new Dictionary<string, object>
            {
                ["sub"] = userId.ToString(),
                ["role"] = role,
            },
        };
        return new JsonWebTokenHandler().CreateToken(descriptor);
    }
}
