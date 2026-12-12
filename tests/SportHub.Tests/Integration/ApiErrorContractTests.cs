using System.Net;
using System.Text.Json;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Integration;

/// <summary>Kiểm khuôn lỗi ProblemDetails qua HTTP thật (SC-07, D-06).</summary>
[Collection(PostgresCollection.Name)]
public class ApiErrorContractTests : IAsyncLifetime
{
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public ApiErrorContractTests(PostgresFixture fx) => _factory = new ApiFactory(fx.ConnectionString);

    public Task InitializeAsync()
    {
        _client = _factory.CreateClient();
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task OwnerEndpoint_WithoutToken_Returns401ProblemWithSessionExpiredCode()
    {
        var res = await _client.GetAsync("/api/owner/schedule");

        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.Equal("application/problem+json", res.Content.Headers.ContentType?.MediaType);
        using var body = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.SessionExpired, body.RootElement.GetProperty("code").GetString());
        Assert.Equal(401, body.RootElement.GetProperty("status").GetInt32());
    }

    [Fact]
    public async Task OwnerEndpoint_WithForgedToken_Returns401()
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, "/api/owner/schedule");
        req.Headers.Authorization = new("Bearer", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.bad-signature");

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task SwaggerDocument_Generated_ListsSkeletonEndpointsAndBearerScheme()
    {
        var res = await _client.GetAsync("/swagger/v1/swagger.json");

        res.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        var paths = doc.RootElement.GetProperty("paths").EnumerateObject().Select(p => p.Name).ToList();
        Assert.Contains("/api/owner/schedule", paths);
        Assert.Contains("/api/bookings/cart/validate", paths);
        Assert.True(doc.RootElement.GetProperty("components").GetProperty("securitySchemes").TryGetProperty("Bearer", out _));
    }
}
