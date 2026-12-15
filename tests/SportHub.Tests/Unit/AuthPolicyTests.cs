using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.JsonWebTokens;
using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc01Auth;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.ValueObjects;
using SportHub.Infrastructure.Services;

namespace SportHub.Tests.Unit;

/// <summary>Kiểm chính sách mật khẩu BR-013, băm refresh token và tạo JWT 15 phút BR-014.</summary>
public class AuthPolicyTests
{
    [Theory]
    [InlineData("matkhau1")]
    [InlineData("SportHub2026!")]
    [InlineData("1234567a")]
    public void ValidatePasswordPolicy_Valid_DoesNotThrow(string password)
        => AuthUseCase.ValidatePasswordPolicy(password);

    [Theory]
    [InlineData("")]
    [InlineData("abc1234")]          // < 8 ký tự
    [InlineData("abcdefgh")]         // thiếu chữ số
    [InlineData("12345678")]         // thiếu chữ cái
    public void ValidatePasswordPolicy_Invalid_ThrowsInvalidInput(string password)
    {
        var ex = Assert.Throws<DomainException>(() => AuthUseCase.ValidatePasswordPolicy(password));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public void ValidatePasswordPolicy_LongerThan64_ThrowsInvalidInput()
    {
        var tooLong = new string('a', 64) + "1";
        var ex = Assert.Throws<DomainException>(() => AuthUseCase.ValidatePasswordPolicy(tooLong));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public void HashToken_Returns64CharLowercaseHex()
    {
        var hash = AuthUseCase.HashToken("sample-refresh-token");
        Assert.Equal(64, hash.Length);
        Assert.Equal(hash, hash.ToLowerInvariant());
        Assert.Equal(hash, AuthUseCase.HashToken("sample-refresh-token"));
    }

    [Theory]
    [InlineData(UserRole.Customer, "CUSTOMER")]
    [InlineData(UserRole.Owner, "OWNER")]
    public void JwtTokenService_Creates15MinuteTokenWithSubAndRoleClaims(UserRole role, string expectedRole)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SigningKey"] = "unit-test-signing-key-0123456789-abcdefghijkl",
                ["Jwt:Issuer"] = "SportHub",
                ["Jwt:Audience"] = "SportHub.Web",
            })
            .Build();

        var service = new JwtTokenService(config);
        var now = new DateTimeOffset(2026, 12, 15, 10, 0, 0, TimeSpan.Zero);
        var userId = Guid.NewGuid();
        var account = new Account(userId, EmailAddress.Create("test@sporthub.vn"), PhoneNumber.Create("0901234567"), role);

        var issued = service.CreateAccessToken(account, now);

        Assert.Equal(now.AddMinutes(15), issued.ExpiresAt);
        var jwt = new JsonWebTokenHandler().ReadJsonWebToken(issued.Token);
        Assert.Equal(userId.ToString(), jwt.Subject);
        Assert.Equal(expectedRole, jwt.GetClaim("role").Value);
        Assert.Equal("SportHub", jwt.Issuer);
        Assert.Contains("SportHub.Web", jwt.Audiences);
    }
}
