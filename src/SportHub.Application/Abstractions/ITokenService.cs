namespace SportHub.Application.Abstractions;

/// <summary>Access token đã ký và thời điểm hết hạn.</summary>
public record AccessToken(string Token, DateTimeOffset ExpiresAt);

/// <summary>Tạo access token JWT 15 phút chứa <c>sub</c> và <c>role</c> (BR-014). Infrastructure cài.</summary>
public interface ITokenService
{
    AccessToken CreateAccessToken(Account account, DateTimeOffset now);
}