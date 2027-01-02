using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Application.Features.Uc15OwnerRevenue;
using SportHub.Domain.Entities;
using SportHub.Infrastructure.Identity;

namespace SportHub.Tests.Integration;

/// <summary>Kiểm tích hợp UC-15: phân quyền OWNER, validate khoảng ngày và tổng hợp 03 nguồn doanh thu từ PostgreSQL.</summary>
[Collection(PostgresCollection.Name)]
public class OwnerRevenueApiTests : IAsyncLifetime
{
    private readonly PostgresFixture _fx;
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public OwnerRevenueApiTests(PostgresFixture fx)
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
    public async Task Unauthenticated_ReturnsUnauthorized()
    {
        _client.DefaultRequestHeaders.Authorization = null;
        var res = await _client.GetAsync("/api/owner/revenue?from=2026-12-10&to=2026-12-15");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task CustomerRole_IsForbiddenFromOwnerRevenueEndpoint()
    {
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", SignToken(Guid.NewGuid(), "CUSTOMER"));

        var res = await _client.GetAsync("/api/owner/revenue?from=2026-12-10&to=2026-12-15");
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Owner_InvalidDateRange_ReturnsBadRequest()
    {
        await using var db = _fx.CreateContext();
        var owner = await db.UserProfiles.FirstAsync();
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", SignToken(owner.Id, "OWNER"));

        var res = await _client.GetAsync("/api/owner/revenue?from=2026-12-20&to=2026-12-15");
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Owner_GetsThreeSourceRevenueReport_FromSeededPostgresData()
    {
        // Dùng một ngày tách biệt để không bị ảnh hưởng bởi test khác trong cùng PostgresCollection
        var playDate = new DateOnly(2027, 03, 10);
        var userId = Guid.NewGuid();
        var phone = $"09{Random.Shared.Next(10000000, 99999999)}";
        var email = $"rev-{userId:N}@sporthub.vn";
        var orderId = Guid.NewGuid();
        var itemId = Guid.NewGuid();
        var slotId = Guid.NewGuid();
        var membershipTimeUtc = new DateTimeOffset(2027, 03, 10, 4, 0, 0, TimeSpan.Zero); // 11:00 VN

        await using (var db = _fx.CreateContext())
        {
            var owner = await db.UserProfiles.FirstAsync();
            _client.DefaultRequestHeaders.Authorization =
                new AuthenticationHeaderValue("Bearer", SignToken(owner.Id, "OWNER"));

            db.Users.Add(new AppUser
            {
                Id = userId,
                UserName = phone,
                NormalizedUserName = phone,
                PhoneNumber = phone,
                Email = email,
                NormalizedEmail = email.ToUpperInvariant(),
            });
            db.UserProfiles.Add(new User(userId, "Khách Doanh Thu", membershipTimeUtc));
            db.MembershipOrders.Add(new MembershipOrder(
                userId, 199_000, "MOCK_QR", null, membershipTimeUtc.AddDays(30), membershipTimeUtc));
            await db.SaveChangesAsync();

            // Chèn trực tiếp 01 đơn hoàn tất (160k, 2 giờ ở Sân 1) và 01 hạng mục khách hủy (cọc 60k, hoàn 30k -> giữ lại 30k)
            var cancelledItemId = Guid.NewGuid();
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO booking_order (id, user_id, play_date, booking_channel, applied_tier, check_in_code, is_code_active, created_at)
                VALUES ({orderId}, {userId}, {playDate}, 'ONLINE', 'FREE', '199888', false, {membershipTimeUtc});

                INSERT INTO booking_court_item (id, booking_order_id, court_id, start_time, end_time, item_paid_amount, refunded_amount, item_status, checked_in_at, cancelled_at)
                VALUES ({itemId}, {orderId}, 1, {membershipTimeUtc}, {membershipTimeUtc.AddHours(2)}, 160000, 0, 'COMPLETED', {membershipTimeUtc}, NULL),
                       ({cancelledItemId}, {orderId}, 2, {membershipTimeUtc.AddHours(2)}, {membershipTimeUtc.AddHours(3)}, 60000, 30000, 'CANCELLED_BY_USER', NULL, {membershipTimeUtc});

                INSERT INTO booking_slot (id, booking_court_item_id, court_id, play_date, slot_hour, applied_unit_price, is_active_slot)
                VALUES ({slotId}, {itemId}, 1, {playDate}, 10, 80000, true),
                       ({Guid.NewGuid()}, {itemId}, 1, {playDate}, 11, 80000, true),
                       ({Guid.NewGuid()}, {cancelledItemId}, 2, {playDate}, 12, 60000, false);
                """);
        }

        var res = await _client.GetAsync("/api/owner/revenue?from=2027-03-10&to=2027-03-10");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        var report = await res.Content.ReadFromJsonAsync<OwnerRevenueReportDto>();
        Assert.NotNull(report);
        Assert.Equal(160_000, report!.CompletedBookingRevenue);
        Assert.Equal(30_000, report.RetainedDepositRevenue);
        Assert.Equal(199_000, report.MembershipRevenue);
        Assert.Equal(30_000, report.TotalRefundAmount);
        Assert.Equal(389_000, report.NetRevenue);
        Assert.Equal(2, report.TotalBookedHours);
        Assert.Single(report.DailySeries);
        Assert.Equal(6, report.CourtBreakdown.Count);
        Assert.Equal(160_000, report.CourtBreakdown.First(c => c.CourtId == 1).NetRevenue);
        Assert.Equal(30_000, report.CourtBreakdown.First(c => c.CourtId == 2).NetRevenue);
    }

    private static string SignToken(Guid userId, string role)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(ApiFactory.TestJwtKey));
        var handler = new JsonWebTokenHandler();
        return handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = "SportHub",
            Audience = "SportHub.Web",
            Claims = new Dictionary<string, object> { ["sub"] = userId.ToString(), ["role"] = role },
            Expires = DateTime.UtcNow.AddMinutes(15),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256),
        });
    }
}
