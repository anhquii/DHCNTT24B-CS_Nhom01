using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using SportHub.Api.Features.Uc01Auth;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Integration;

/// <summary>Kiểm tích hợp UC-01 &amp; UC-02: đăng ký, đăng nhập, khóa 5 lần sai, xoay vòng refresh token, phân quyền (FR-001, BR-013, BR-014).</summary>
[Collection(PostgresCollection.Name)]
public class AuthFlowTests : IAsyncLifetime
{
    private readonly ApiFactory _factory;
    private HttpClient _client = null!;

    public AuthFlowTests(PostgresFixture fx) => _factory = new ApiFactory(fx.ConnectionString);

    public Task InitializeAsync()
    {
        _client = _factory.CreateClient(new() { HandleCookies = false });
        return Task.CompletedTask;
    }

    public async Task DisposeAsync() => await _factory.DisposeAsync();

    [Fact]
    public async Task Register_ThenMe_ReturnsCustomerProfileAndSetsHttpOnlyRefreshCookie()
    {
        var phone = NextPhone();
        var email = $"reg-{phone}@sporthub.vn";

        var regRes = await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Nguyễn Văn An", phone, email, "MatKhau123"));

        Assert.Equal(HttpStatusCode.Created, regRes.StatusCode);
        var setCookie = ExtractRefreshCookie(regRes);
        Assert.False(string.IsNullOrWhiteSpace(setCookie));
        Assert.True(regRes.Headers.TryGetValues("Set-Cookie", out var rawCookies));
        var refreshHeader = rawCookies!.Single(c => c.StartsWith($"{AuthController.RefreshCookieName}=", StringComparison.Ordinal));
        Assert.Contains("httponly", refreshHeader, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", refreshHeader, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", refreshHeader, StringComparison.OrdinalIgnoreCase);

        var body = await regRes.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(body);
        Assert.Equal("CUSTOMER", body!.User.Role);
        Assert.Equal("FREE", body.User.Tier);
        Assert.Equal(phone, body.User.Phone);
        Assert.Equal(email, body.User.Email);

        // Gọi /api/auth/me bằng access token vừa nhận
        using var meReq = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        meReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", body.AccessToken);
        var meRes = await _client.SendAsync(meReq);

        Assert.Equal(HttpStatusCode.OK, meRes.StatusCode);
        using var meDoc = JsonDocument.Parse(await meRes.Content.ReadAsStringAsync());
        Assert.Equal("Nguyễn Văn An", meDoc.RootElement.GetProperty("fullName").GetString());
    }

    [Fact]
    public async Task Register_DuplicatePhoneOrEmail_Returns409AccountAlreadyExists()
    {
        var phone = NextPhone();
        var email = $"dup-{phone}@sporthub.vn";

        var first = await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Khách Một", phone, email, "MatKhau123"));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        // Trùng số điện thoại
        var dupPhone = await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Khách Hai", phone, $"other-{phone}@sporthub.vn", "MatKhau123"));
        Assert.Equal(HttpStatusCode.Conflict, dupPhone.StatusCode);
        Assert.Equal(ErrorCodes.AccountAlreadyExists, await ReadErrorCodeAsync(dupPhone));

        // Trùng email
        var dupEmail = await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Khách Ba", NextPhone(), email, "MatKhau123"));
        Assert.Equal(HttpStatusCode.Conflict, dupEmail.StatusCode);
        Assert.Equal(ErrorCodes.AccountAlreadyExists, await ReadErrorCodeAsync(dupEmail));
    }

    [Fact]
    public async Task Login_ByPhoneAndEmail_Succeeds_AndCustomerCallingOwnerApiReturns403()
    {
        var phone = NextPhone();
        var email = $"login-{phone}@sporthub.vn";
        await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Trần Thị Bình", phone, email, "MatKhau123"));

        // Đăng nhập bằng SĐT
        var byPhone = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest(phone, "MatKhau123"));
        Assert.Equal(HttpStatusCode.OK, byPhone.StatusCode);

        // Đăng nhập bằng Email
        var byEmail = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest(email, "MatKhau123"));
        Assert.Equal(HttpStatusCode.OK, byEmail.StatusCode);
        var auth = await byEmail.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(auth);

        // Khách gọi API của OWNER → 403 E-SportHub-009
        using var ownerReq = new HttpRequestMessage(HttpMethod.Get, "/api/owner/schedule");
        ownerReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", auth!.AccessToken);
        var ownerRes = await _client.SendAsync(ownerReq);

        Assert.Equal(HttpStatusCode.Forbidden, ownerRes.StatusCode);
        Assert.Equal(ErrorCodes.Forbidden, await ReadErrorCodeAsync(ownerRes));
    }

    [Fact]
    public async Task Login_FiveWrongPasswords_LocksAccountWith423()
    {
        var phone = NextPhone();
        var email = $"lock-{phone}@sporthub.vn";
        await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Lê Văn Cường", phone, email, "MatKhau123"));

        // 4 lần sai đầu trả 401 E-012
        for (var i = 0; i < 4; i++)
        {
            var bad = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest(phone, "SaiMatKhau1"));
            Assert.Equal(HttpStatusCode.Unauthorized, bad.StatusCode);
            Assert.Equal(ErrorCodes.InvalidCredentials, await ReadErrorCodeAsync(bad));
        }

        // Lần sai thứ 5 khóa tài khoản → 423 E-016
        var fifth = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest(phone, "SaiMatKhau1"));
        Assert.Equal((HttpStatusCode)423, fifth.StatusCode);
        Assert.Equal(ErrorCodes.AccountLockedOut, await ReadErrorCodeAsync(fifth));

        // Đang bị khóa thì nhập đúng mật khẩu vẫn 423 E-016
        var locked = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest(phone, "MatKhau123"));
        Assert.Equal((HttpStatusCode)423, locked.StatusCode);
        Assert.Equal(ErrorCodes.AccountLockedOut, await ReadErrorCodeAsync(locked));
    }

    [Fact]
    public async Task Refresh_RotatesToken_AndReusingOldTokenRevokesWholeSession()
    {
        var phone = NextPhone();
        var regRes = await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Phạm Minh Đức", phone, $"rot-{phone}@sporthub.vn", "MatKhau123"));
        Assert.Equal(HttpStatusCode.Created, regRes.StatusCode);
        var cookie1 = ExtractRefreshCookie(regRes)!;

        // Lần 1: xoay vòng token1 → token2
        using var refreshReq1 = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        refreshReq1.Headers.Add("Cookie", cookie1);
        var refreshRes1 = await _client.SendAsync(refreshReq1);
        Assert.Equal(HttpStatusCode.OK, refreshRes1.StatusCode);
        var cookie2 = ExtractRefreshCookie(refreshRes1)!;
        Assert.NotEqual(cookie1, cookie2);

        // Tái sử dụng token1 (đã bị thu hồi) → 401 E-017 và thu hồi luôn token2
        using var replayReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        replayReq.Headers.Add("Cookie", cookie1);
        var replayRes = await _client.SendAsync(replayReq);
        Assert.Equal(HttpStatusCode.Unauthorized, replayRes.StatusCode);
        Assert.Equal(ErrorCodes.SessionExpired, await ReadErrorCodeAsync(replayRes));

        // Token2 cũng bị thu hồi do phát hiện reuse → 401 E-017
        using var afterReuseReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        afterReuseReq.Headers.Add("Cookie", cookie2);
        var afterReuseRes = await _client.SendAsync(afterReuseReq);
        Assert.Equal(HttpStatusCode.Unauthorized, afterReuseRes.StatusCode);
        Assert.Equal(ErrorCodes.SessionExpired, await ReadErrorCodeAsync(afterReuseRes));
    }

    [Fact]
    public async Task Logout_RevokesRefreshToken()
    {
        var phone = NextPhone();
        var regRes = await _client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("Hoàng Lan", phone, $"out-{phone}@sporthub.vn", "MatKhau123"));
        var cookie = ExtractRefreshCookie(regRes)!;

        using var logoutReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout");
        logoutReq.Headers.Add("Cookie", cookie);
        var logoutRes = await _client.SendAsync(logoutReq);
        Assert.Equal(HttpStatusCode.NoContent, logoutRes.StatusCode);

        // Sau khi đăng xuất, refresh bằng cookie cũ bị từ chối 401 E-017
        using var refreshReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh");
        refreshReq.Headers.Add("Cookie", cookie);
        var refreshRes = await _client.SendAsync(refreshReq);
        Assert.Equal(HttpStatusCode.Unauthorized, refreshRes.StatusCode);
        Assert.Equal(ErrorCodes.SessionExpired, await ReadErrorCodeAsync(refreshRes));
    }

    private static int _phoneSeq = 100000;
    private static string NextPhone() => $"0912{Interlocked.Increment(ref _phoneSeq):D6}";

    private static string? ExtractRefreshCookie(HttpResponseMessage response)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var cookies)) return null;
        var raw = cookies.FirstOrDefault(c => c.StartsWith($"{AuthController.RefreshCookieName}=", StringComparison.Ordinal));
        return raw?.Split(';', 2)[0];
    }

    private static async Task<string?> ReadErrorCodeAsync(HttpResponseMessage res)
    {
        using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("code").GetString();
    }
}
