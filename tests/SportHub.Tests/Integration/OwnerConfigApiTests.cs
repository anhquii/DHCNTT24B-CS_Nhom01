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
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public OwnerConfigApiTests(PostgresFixture fx)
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
        }
        finally
        {
            // Khôi phục dữ liệu seed ban đầu cho các test khác cùng collection
            await _client.PutAsJsonAsync("/api/owner/courts/1",
                new UpdateCourtInput(originalCourt1.Name, originalCourt1.Description));
            await _client.PutAsJsonAsync("/api/owner/pricing-config",
                new UpdatePricingConfigInput(
                    originalPricing.OpenHour, originalPricing.CloseHour,
                    originalPricing.PeakStartHour, originalPricing.PeakEndHour,
                    originalPricing.NormalPriceFree, originalPricing.PeakPriceFree,
                    originalPricing.NormalPricePro, originalPricing.PeakPricePro,
                    originalPricing.ProPlanPrice, originalPricing.ProDurationDays));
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
