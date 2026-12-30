using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Application.Common;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Infrastructure.Identity;

namespace SportHub.Tests.Integration;

/// <summary>Kiểm tích hợp UC-07 &amp; UC-08: xem đơn, phân quyền sở hữu, xem trước hoàn tiền, hủy lẻ &amp; hủy cả đơn, đối chiếu vw_order_summary.</summary>
[Collection(PostgresCollection.Name)]
public class MyBookingsAndCancelApiTests : IAsyncLifetime
{
    private readonly PostgresFixture _fx;
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public MyBookingsAndCancelApiTests(PostgresFixture fx)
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
    public async Task MyBookings_AndPartialThenFullCancel_WorksEndToEndAndMatchesSqlView()
    {
        var userId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();
        var orderId = Guid.NewGuid();
        var item1Id = Guid.NewGuid();
        var item2Id = Guid.NewGuid();

        // Ngày chơi cách hiện tại 30 ngày -> luôn thỏa >= 8 giờ trước giờ chơi (hoàn 100% số đã trả)
        var playDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(30));
        var startUtc = new DateTimeOffset(playDate.Year, playDate.Month, playDate.Day, 17, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime();
        var endUtc = startUtc.AddHours(2);

        await using (var db = _fx.CreateContext())
        {
            await SeedUserAsync(db, userId, "0933111222", $"u1-{userId:N}@sporthub.vn", "Khách Hàng A");
            await SeedUserAsync(db, otherUserId, "0933111333", $"u2-{otherUserId:N}@sporthub.vn", "Khách Hàng B");

            // Chèn 1 đơn gồm 2 hạng mục (Sân 1 trả 100% = 240k; Sân 2 cọc 20% = 48k)
            await db.Database.ExecuteSqlInterpolatedAsync($@"
                INSERT INTO booking_order (id, user_id, play_date, booking_channel, applied_tier, check_in_code, is_code_active, qr_payload, created_at)
                VALUES ({orderId}, {userId}, {playDate}, 'ONLINE', 'FREE', '088899', TRUE, 'QR-TEST-088899', {DateTimeOffset.UtcNow});

                INSERT INTO booking_court_item (id, booking_order_id, court_id, start_time, end_time, item_paid_amount, refunded_amount, item_status)
                VALUES
                  ({item1Id}, {orderId}, 1, {startUtc}, {endUtc}, 240000, 0, 'CONFIRMED'),
                  ({item2Id}, {orderId}, 2, {startUtc}, {endUtc}, 48000, 0, 'CONFIRMED');

                INSERT INTO booking_slot (id, booking_court_item_id, court_id, play_date, slot_hour, applied_unit_price, is_active_slot)
                VALUES
                  ({Guid.NewGuid()}, {item1Id}, 1, {playDate}, 17, 120000, TRUE),
                  ({Guid.NewGuid()}, {item1Id}, 1, {playDate}, 18, 120000, TRUE),
                  ({Guid.NewGuid()}, {item2Id}, 2, {playDate}, 17, 120000, TRUE),
                  ({Guid.NewGuid()}, {item2Id}, 2, {playDate}, 18, 120000, TRUE);
            ");
        }

        // 1. Khách B xem đơn của Khách A -> 403 E-SportHub-009
        using (var forbiddenReq = new HttpRequestMessage(HttpMethod.Get, $"/api/bookings/me/{orderId}"))
        {
            forbiddenReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", SignToken(otherUserId, "CUSTOMER"));
            var forbiddenRes = await _client.SendAsync(forbiddenReq);
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);
            using var doc = JsonDocument.Parse(await forbiddenRes.Content.ReadAsStringAsync());
            Assert.Equal(ErrorCodes.Forbidden, doc.RootElement.GetProperty("code").GetString());
        }

        // 2. Khách A xem danh sách & chi tiết đơn (UC-07)
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", SignToken(userId, "CUSTOMER"));

        var list = await _client.GetFromJsonAsync<PagedResult<MyBookingSummaryDto>>("/api/bookings/me?page=1&pageSize=10");
        Assert.NotNull(list);
        Assert.Equal(1, list!.TotalCount);
        Assert.Equal("088899", list.Items[0].CheckInCode);
        Assert.Equal(480_000, list.Items[0].TotalAmount);
        Assert.Equal(192_000, list.Items[0].ActiveRemainingAmount);

        // 3. Xem trước tiền hoàn cho item1 (UC-08)
        var preview = await _client.GetFromJsonAsync<CancelPreviewDto>($"/api/bookings/me/{orderId}/cancel-preview?itemId={item1Id}");
        Assert.NotNull(preview);
        Assert.Equal(240_000, preview!.TotalEstimatedRefund);
        Assert.Equal(0, preview.TotalRetainedAmount);

        // 4. Hủy lẻ item1 -> hoàn 240k, giải phóng slot Sân 1, mã Check-in vẫn còn hiệu lực
        var cancel1Res = await _client.PostAsync($"/api/bookings/me/{orderId}/items/{item1Id}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, cancel1Res.StatusCode);
        var cancel1 = await cancel1Res.Content.ReadFromJsonAsync<CancelBookingResultDto>();
        Assert.Equal(240_000, cancel1!.TotalRefundedAmount);
        Assert.True(cancel1.IsCodeActive);
        Assert.Equal("CONFIRMED", cancel1.DerivedOrderStatus);
        Assert.Equal(192_000, cancel1.ActiveRemainingAmount);

        // Đối chiếu Domain với view vw_order_summary + kiểm tra DEPOSIT_REFUND và AuditLog
        await using (var db = _fx.CreateContext())
        {
            var releasedSlots = await db.BookingSlots.Where(s => s.BookingCourtItemId == item1Id).ToListAsync();
            Assert.All(releasedSlots, s => Assert.False(s.IsActiveSlot));

            var refundTx = await db.PaymentTransactions.SingleAsync(t => t.BookingCourtItemId == item1Id);
            Assert.Equal(TransactionType.DepositRefund, refundTx.TxType);
            Assert.Equal(240_000, refundTx.Amount);

            var auditCount = await db.AuditLogs.CountAsync(a => a.EntityId == item1Id.ToString());
            Assert.Equal(2, auditCount); // RefundIssued + ItemCancelled

            var reloaded = await db.BookingOrders
                .Include(o => o.Items).ThenInclude(i => i.Slots)
                .SingleAsync(o => o.Id == orderId);
            Assert.Equal(480_000, reloaded.TotalAmount);
            Assert.Equal(288_000, reloaded.PaidAmount);
            Assert.Equal(240_000, reloaded.RefundedAmount);
            Assert.Equal(192_000, reloaded.ActiveRemainingAmount);
            Assert.False(reloaded.IsFullyPaid);
        }

        // 5. Hủy cả phần còn lại của đơn -> hoàn 48k, mã Check-in bị vô hiệu hóa
        var cancelAllRes = await _client.PostAsync($"/api/bookings/me/{orderId}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, cancelAllRes.StatusCode);
        var cancelAll = await cancelAllRes.Content.ReadFromJsonAsync<CancelBookingResultDto>();
        Assert.Equal(48_000, cancelAll!.TotalRefundedAmount);
        Assert.False(cancelAll.IsCodeActive);
        Assert.Equal("CANCELLED_BY_USER", cancelAll.DerivedOrderStatus);
        Assert.Equal(0, cancelAll.ActiveRemainingAmount);

        // Kiểm lại chi tiết đơn sau khi hủy toàn bộ (có đủ 2 chứng từ DEPOSIT_REFUND)
        var detailAfter = await _client.GetFromJsonAsync<MyBookingDetailDto>($"/api/bookings/me/{orderId}");
        Assert.NotNull(detailAfter);
        Assert.False(detailAfter!.IsCodeActive);
        Assert.Equal("CANCELLED_BY_USER", detailAfter.DerivedStatus);
        Assert.Equal(288_000, detailAfter.RefundedAmount);
        Assert.Equal(2, detailAfter.Transactions.Count(t => t.TxType == "DEPOSIT_REFUND"));
    }

    [Fact]
    public async Task ConcurrentCancelItem_OnlyOneSucceedsAndRefundsOnce()
    {
        var userId = Guid.NewGuid();
        var orderId = Guid.NewGuid();
        var itemId = Guid.NewGuid();
        var playDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(30));
        var startUtc = new DateTimeOffset(playDate.Year, playDate.Month, playDate.Day, 17, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime();
        var endUtc = startUtc.AddHours(2);

        await using (var db = _fx.CreateContext())
        {
            await SeedUserAsync(db, userId, $"0934{Random.Shared.Next(100000, 999999)}", $"conc-{userId:N}@sporthub.vn", "Khách Song Song");
            await db.Database.ExecuteSqlInterpolatedAsync($@"
                INSERT INTO booking_order (id, user_id, play_date, booking_channel, applied_tier, check_in_code, is_code_active, qr_payload, created_at)
                VALUES ({orderId}, {userId}, {playDate}, 'ONLINE', 'FREE', '077788', TRUE, 'QR-TEST-077788', {DateTimeOffset.UtcNow});

                INSERT INTO booking_court_item (id, booking_order_id, court_id, start_time, end_time, item_paid_amount, refunded_amount, item_status)
                VALUES ({itemId}, {orderId}, 3, {startUtc}, {endUtc}, 240000, 0, 'CONFIRMED');

                INSERT INTO booking_slot (id, booking_court_item_id, court_id, play_date, slot_hour, applied_unit_price, is_active_slot)
                VALUES
                  ({Guid.NewGuid()}, {itemId}, 3, {playDate}, 17, 120000, TRUE),
                  ({Guid.NewGuid()}, {itemId}, 3, {playDate}, 18, 120000, TRUE);
            ");
        }

        using var c1 = _factory.CreateClient();
        using var c2 = _factory.CreateClient();
        var token = SignToken(userId, "CUSTOMER");
        c1.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        c2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var results = await Task.WhenAll(
            c1.PostAsync($"/api/bookings/me/{orderId}/items/{itemId}/cancel", null),
            c2.PostAsync($"/api/bookings/me/{orderId}/items/{itemId}/cancel", null));

        Assert.Equal(1, results.Count(r => r.StatusCode == HttpStatusCode.OK));
        Assert.Equal(1, results.Count(r => r.StatusCode != HttpStatusCode.OK));

        await using (var db = _fx.CreateContext())
        {
            var refundTxs = await db.PaymentTransactions
                .Where(t => t.BookingCourtItemId == itemId && t.TxType == TransactionType.DepositRefund)
                .ToListAsync();
            Assert.Single(refundTxs);
            Assert.Equal(240_000, refundTxs[0].Amount);
        }
    }

    [Fact]
    public async Task MyBookings_InvalidPageOrPageSize_Returns400E018()
    {
        var userId = Guid.NewGuid();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", SignToken(userId, "CUSTOMER"));

        var badPage = await _client.GetAsync("/api/bookings/me?page=0&pageSize=10");
        Assert.Equal(HttpStatusCode.BadRequest, badPage.StatusCode);
        using (var doc = JsonDocument.Parse(await badPage.Content.ReadAsStringAsync()))
            Assert.Equal(ErrorCodes.InvalidInput, doc.RootElement.GetProperty("code").GetString());

        var badSize = await _client.GetAsync("/api/bookings/me?page=1&pageSize=200");
        Assert.Equal(HttpStatusCode.BadRequest, badSize.StatusCode);
        using (var doc = JsonDocument.Parse(await badSize.Content.ReadAsStringAsync()))
            Assert.Equal(ErrorCodes.InvalidInput, doc.RootElement.GetProperty("code").GetString());
    }

    private static async Task SeedUserAsync(
        SportHub.Infrastructure.Persistence.SportHubDbContext db,
        Guid id, string phone, string email, string fullName)
    {
        db.Users.Add(new AppUser
        {
            Id = id,
            UserName = phone,
            NormalizedUserName = phone,
            PhoneNumber = phone,
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        });
        db.UserProfiles.Add(new User(id, fullName, DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();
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
