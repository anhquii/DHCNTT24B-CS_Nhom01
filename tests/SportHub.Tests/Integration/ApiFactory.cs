using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Application.Abstractions;

namespace SportHub.Tests.Integration;

/// <summary>
/// Chạy SportHub.Api thật trong bộ nhớ, nối vào PostgreSQL của <see cref="PostgresFixture"/>.
/// Khóa JWT ở đây chỉ dùng cho test, không phải khóa thật.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    public const string TestJwtKey = "test-only-signing-key-0123456789-abcdefghijklmnop";

    private readonly string _connectionString;
    private readonly IClock? _clock;

    /// <param name="clock">Đồng hồ giả để kiểm mốc giờ; bỏ trống thì dùng giờ thật.</param>
    public ApiFactory(string connectionString, IClock? clock = null)
    {
        _connectionString = connectionString;
        _clock = clock;
    }

    /// <summary>Client đã đăng nhập với vai trò cho trước, không cần tạo tài khoản.</summary>
    public HttpClient CreateClientAs(Guid userId, string role)
    {
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = "SportHub", Audience = "SportHub.Web", Expires = DateTime.UtcNow.AddMinutes(5),
            Subject = new ClaimsIdentity([new Claim("sub", userId.ToString()), new Claim("role", role)]),
            SigningCredentials = new(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtKey)), SecurityAlgorithms.HmacSha256),
        });
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:SportHub", _connectionString);
        builder.UseSetting("Jwt:SigningKey", TestJwtKey);
        builder.UseSetting("Qr:SigningKey", "test-only-qr-key-0123456789-abcdefghij");
        builder.UseSetting("Jwt:Issuer", "SportHub");
        builder.UseSetting("Jwt:Audience", "SportHub.Web");
        if (_clock is not null) builder.ConfigureTestServices(s => s.AddSingleton(_clock));
    }
}
