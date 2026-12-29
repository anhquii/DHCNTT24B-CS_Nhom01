using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SportHub.Application.Abstractions;
using SportHub.Domain.Enums;

namespace SportHub.Infrastructure.Services;

/// <summary>
/// Tạo access token JWT HS256 có hiệu lực 15 phút (BR-014).
/// Claim ngắn (<c>sub</c>, <c>role</c>) khớp với <c>AuthenticationSetup</c>.
/// </summary>
public class JwtTokenService : ITokenService
{
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(15);

    private readonly SigningCredentials _credentials;
    private readonly string _issuer;
    private readonly string _audience;
    private readonly JsonWebTokenHandler _handler = new();

    public JwtTokenService(IConfiguration config)
    {
        var signingKey = config["Jwt:SigningKey"]
            ?? throw new InvalidOperationException("Thiếu cấu hình Jwt:SigningKey.");
        var keyBytes = Encoding.UTF8.GetBytes(signingKey);
        if (keyBytes.Length < 32)
            throw new InvalidOperationException("Jwt:SigningKey phải từ 32 byte trở lên.");

        _credentials = new SigningCredentials(new SymmetricSecurityKey(keyBytes), SecurityAlgorithms.HmacSha256);
        _issuer = config["Jwt:Issuer"] ?? "SportHub";
        _audience = config["Jwt:Audience"] ?? "SportHub.Web";
    }

    public AccessToken CreateAccessToken(Account account, DateTimeOffset now)
    {
        var expiresAt = now.Add(AccessTokenLifetime);
        var role = account.Role == UserRole.Owner ? "OWNER" : "CUSTOMER";

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _issuer,
            Audience = _audience,
            NotBefore = now.UtcDateTime,
            IssuedAt = now.UtcDateTime,
            Expires = expiresAt.UtcDateTime,
            SigningCredentials = _credentials,
            Claims = new Dictionary<string, object>
            {
                ["sub"] = account.Id.ToString(),
                ["role"] = role,
                ["jti"] = Guid.NewGuid().ToString("N"),
            },
        };

        var token = _handler.CreateToken(descriptor);
        return new AccessToken(token, expiresAt);
    }
}
