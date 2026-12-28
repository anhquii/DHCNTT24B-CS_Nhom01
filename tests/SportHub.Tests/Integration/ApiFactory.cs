using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SportHub.Tests.Integration;

/// <summary>
/// Chạy SportHub.Api thật trong bộ nhớ, nối vào PostgreSQL của <see cref="PostgresFixture"/>.
/// Khóa JWT ở đây chỉ dùng cho test, không phải khóa thật.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    public const string TestJwtKey = "test-only-signing-key-0123456789-abcdefghijklmnop";

    private readonly string _connectionString;

    public ApiFactory(string connectionString) => _connectionString = connectionString;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:SportHub", _connectionString);
        builder.UseSetting("Jwt:SigningKey", TestJwtKey);
        builder.UseSetting("Qr:SigningKey", "test-only-qr-key-0123456789-abcdefghij");
        builder.UseSetting("Jwt:Issuer", "SportHub");
        builder.UseSetting("Jwt:Audience", "SportHub.Web");
    }
}
