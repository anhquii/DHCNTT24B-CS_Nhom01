using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Application.Features.Uc14OwnerConfig;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Integration;

/// <summary>Kiểm tích hợp UC-14: phân quyền OWNER, cập nhật sân, cập nhật giá kèm AuditLog PRICING_CONFIG_CHANGED.</summary>
[Collection(PostgresCollection.Name)]
public class OwnerConfigApiTests : IAsyncLifetime
{
    private readonly PostgresFixture _fx;
    private readonly TestClock _clock = new()
    {
        // 23:00 giờ Việt Nam (ngoài giờ hoạt động 08:00-22:00)
        Now = new DateTimeOffset(2026, 12, 15, 23, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime()
    };
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public OwnerConfigApiTests(PostgresFixture fx)
    {
        _fx = fx;
        _factory = new ApiFactory(fx.ConnectionString, _clock);
    }

    public Task InitializeAsync()
    {
        _client = _factory.CreateClient();
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task CustomerRole_IsForbiddenFromOwnerConfigEndpoints()
    {
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", SignToken(Guid.NewGuid(), "CUSTOMER"));

        var res = await _client.GetAsync("/api/owner/pricing-config");
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }

    [Fact]
    public async Task Owner_CanReadAndUpdateCourtAndPricingConfig_WithAuditLog()
    {
        await using var dbBefore = _fx.CreateContext();
        var ownerProfile = await dbBefore.UserProfiles.FirstAsync();
        var originalPricing = await dbBefore.SystemPricingConfigs.AsNoTracking().FirstAsync(c => c.Id == 1);
        var originalCourt1 = await dbBefore.Courts.AsNoTracking().FirstAsync(c => c.Id == 1);

        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", SignToken(ownerProfile.Id, "OWNER"));

        try
        {
            // 0. Chưa bật bảo trì -> sửa sân và sửa giá đều bị từ chối 422 E-SportHub-021 (BR-016)
            var courtBeforeMaint = await _client.PutAsJsonAsync("/api/owner/courts/1",
                new UpdateCourtInput("Sân 1 VIP", "Thảm Yonex mới"));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, courtBeforeMaint.StatusCode);
            using (var doc = JsonDocument.Parse(await courtBeforeMaint.Content.ReadAsStringAsync()))
                Assert.Equal(ErrorCodes.MaintenanceRequired, doc.RootElement.GetProperty("code").GetString());

            var priceBeforeMaint = await _client.PutAsJsonAsync("/api/owner/pricing-config",
                new UpdatePricingConfigInput(8, 22, 17, 21, 90_000, 130_000, 60_000, 90_000, 209_000, 30));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, priceBeforeMaint.StatusCode);
            using (var doc = JsonDocument.Parse(await priceBeforeMaint.Content.ReadAsStringAsync()))
                Assert.Equal(ErrorCodes.MaintenanceRequired, doc.RootElement.GetProperty("code").GetString());

            // 0b. Bật bảo trì trong giờ hoạt động (10:00 VN) -> 422 E-SportHub-021
            _clock.Now = new DateTimeOffset(2026, 12, 15, 10, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime();
            var startDuringHours = await _client.PostAsync("/api/owner/maintenance/start", null);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, startDuringHours.StatusCode);

            // 0c. Bật bảo trì ngoài giờ hoạt động (23:00 VN) -> 200
            _clock.Now = new DateTimeOffset(2026, 12, 15, 23, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime();
            var startRes = await _client.PostAsync("/api/owner/maintenance/start", null);
            Assert.Equal(HttpStatusCode.OK, startRes.StatusCode);

            // 1. Lấy danh sách 06 sân
            var courts = await _client.GetFromJsonAsync<List<OwnerCourtDto>>("/api/owner/courts");
            Assert.NotNull(courts);
            Assert.Equal(6, courts!.Count);

            // 2. Cập nhật sân 1
            var courtUpdateRes = await _client.PutAsJsonAsync("/api/owner/courts/1",
                new UpdateCourtInput("Sân 1 VIP", "Thảm Yonex mới"));
            Assert.Equal(HttpStatusCode.OK, courtUpdateRes.StatusCode);
            var updatedCourt = await courtUpdateRes.Content.ReadFromJsonAsync<OwnerCourtDto>();
            Assert.Equal("Sân 1 VIP", updatedCourt!.Name);
            Assert.Equal("Thảm Yonex mới", updatedCourt.Description);

            // 2b. Sân không tồn tại -> 404
            var notFoundCourtRes = await _client.PutAsJsonAsync("/api/owner/courts/99",
                new UpdateCourtInput("Sân 99", "Không tồn tại"));
            Assert.Equal(HttpStatusCode.NotFound, notFoundCourtRes.StatusCode);

            // 3. Gửi giá lẻ không chia hết 1.000 -> 422 E-SportHub-014
            var badPriceRes = await _client.PutAsJsonAsync("/api/owner/pricing-config",
                new UpdatePricingConfigInput(8, 22, 17, 21, 80_500, 120_000, 50_000, 80_000, 199_000, 30));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, badPriceRes.StatusCode);
            using var badDoc = JsonDocument.Parse(await badPriceRes.Content.ReadAsStringAsync());
            Assert.Equal(ErrorCodes.InvalidPrice, badDoc.RootElement.GetProperty("code").GetString());

            // 4. Cập nhật bảng giá hợp lệ -> 200 và ghi AuditLog PRICING_CONFIG_CHANGED
            var goodPriceRes = await _client.PutAsJsonAsync("/api/owner/pricing-config",
                new UpdatePricingConfigInput(8, 22, 17, 21, 90_000, 130_000, 60_000, 90_000, 209_000, 30));
            Assert.Equal(HttpStatusCode.OK, goodPriceRes.StatusCode);
            var updatedPricing = await goodPriceRes.Content.ReadFromJsonAsync<SystemPricingConfigDto>();
            Assert.Equal(90_000, updatedPricing!.NormalPriceFree);
            Assert.Equal(209_000, updatedPricing.ProPlanPrice);

            await using var dbVerify = _fx.CreateContext();
            var pricingAudit = await dbVerify.AuditLogs
                .Where(a => a.ActionType == "PRICING_CONFIG_CHANGED" && a.EntityName == "system_pricing_config")
                .OrderByDescending(a => a.CreatedAt)
                .FirstOrDefaultAsync();
            Assert.NotNull(pricingAudit);
            Assert.Contains("90000", pricingAudit!.NewValueJson);

            // 5. Tắt bảo trì -> 200
            var endRes = await _client.PostAsync("/api/owner/maintenance/end", null);
            Assert.Equal(HttpStatusCode.OK, endRes.StatusCode);
        }
        finally
        {
            // Khôi phục dữ liệu seed ban đầu cho các test khác cùng collection
            _clock.Now = new DateTimeOffset(2026, 12, 15, 23, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime();
            await _client.PostAsync("/api/owner/maintenance/start", null);
            await _client.PutAsJsonAsync("/api/owner/courts/1",
                new UpdateCourtInput(originalCourt1.Name, originalCourt1.Description));
            await _client.PutAsJsonAsync("/api/owner/pricing-config",
                new UpdatePricingConfigInput(
                    originalPricing.OpenHour, originalPricing.CloseHour,
                    originalPricing.PeakStartHour, originalPricing.PeakEndHour,
                    originalPricing.NormalPriceFree, originalPricing.PeakPriceFree,
                    originalPricing.NormalPricePro, originalPricing.PeakPricePro,
                    originalPricing.ProPlanPrice, originalPricing.ProDurationDays));
            await _client.PostAsync("/api/owner/maintenance/end", null);
        }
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
