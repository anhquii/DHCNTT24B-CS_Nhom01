using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using SportHub.Application.Features.Uc03Schedule;

namespace SportHub.Tests.Integration;

/// <summary>Kiểm tích hợp UC-03: GET /api/courts, /api/pricing, /api/schedule trên PostgreSQL thật.</summary>
[Collection(PostgresCollection.Name)]
public class ScheduleApiTests : IAsyncLifetime
{
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public ScheduleApiTests(PostgresFixture fx) => _factory = new ApiFactory(fx.ConnectionString);

    public Task InitializeAsync()
    {
        _client = _factory.CreateClient();
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task GetCourts_ReturnsSixSeededCourtsInOrder()
    {
        var res = await _client.GetAsync("/api/courts");

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var courts = await res.Content.ReadFromJsonAsync<List<CourtDto>>();
        Assert.NotNull(courts);
        Assert.Equal(6, courts!.Count);
        Assert.Equal([1, 2, 3, 4, 5, 6], courts.Select(c => c.CourtNumber).ToArray());
    }

    [Fact]
    public async Task GetPricing_ReturnsSeededDefaultConfig()
    {
        var res = await _client.GetAsync("/api/pricing");

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var pricing = await res.Content.ReadFromJsonAsync<PricingConfigDto>();
        Assert.NotNull(pricing);
        Assert.Equal(8, pricing!.OpenHour);
        Assert.Equal(22, pricing.CloseHour);
        Assert.Equal(17, pricing.PeakStartHour);
        Assert.Equal(21, pricing.PeakEndHour);
        Assert.Equal(80_000, pricing.NormalPriceFree);
        Assert.Equal(120_000, pricing.PeakPriceFree);
        Assert.Equal(50_000, pricing.NormalPricePro);
        Assert.Equal(80_000, pricing.PeakPricePro);
        Assert.Equal(199_000, pricing.ProPlanPrice);
    }

    [Fact]
    public async Task GetSchedule_FutureDateWithinWindow_ReturnsSixCourtsWith14AvailableSlotsEach()
    {
        var targetDate = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7).AddDays(2));
        var res = await _client.GetAsync($"/api/schedule?date={targetDate:yyyy-MM-dd}");

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var schedule = await res.Content.ReadFromJsonAsync<ScheduleResponseDto>();
        Assert.NotNull(schedule);
        Assert.Equal(targetDate, schedule!.PlayDate);
        Assert.Equal("FREE", schedule.AppliedTier);
        Assert.Equal(6, schedule.Courts.Count);
        Assert.All(schedule.Courts, court =>
        {
            Assert.Equal(14, court.Slots.Count);
            Assert.All(court.Slots, slot => Assert.Equal(ScheduleUseCase.SlotAvailable, slot.Status));
        });
    }

    [Fact]
    public async Task GetSchedule_DateBeyondAdvanceWindow_ReturnsBadRequest()
    {
        var tooFarDate = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7).AddDays(90));
        var res = await _client.GetAsync($"/api/schedule?date={tooFarDate:yyyy-MM-dd}");

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        Assert.Equal("E-SportHub-018", doc.RootElement.GetProperty("code").GetString());
    }

    [Fact]
    public async Task SwaggerDocument_IncludesUc03Endpoints()
    {
        var res = await _client.GetAsync("/swagger/v1/swagger.json");
        res.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        var paths = doc.RootElement.GetProperty("paths").EnumerateObject().Select(p => p.Name).ToList();

        Assert.Contains("/api/courts", paths);
        Assert.Contains("/api/pricing", paths);
        Assert.Contains("/api/schedule", paths);
    }
}
