namespace SportHub.Application.Features.Uc01Auth;

/// <summary>Thông tin người dùng trả về sau khi đăng nhập, đăng ký hoặc gọi <c>/api/auth/me</c>.</summary>
public sealed record AuthUserDto(
    Guid Id,
    string FullName,
    string Email,
    string Phone,
    string Role,
    string Tier,
    DateTimeOffset? ProExpiresAt);

/// <summary>Kết quả đăng ký/đăng nhập gồm access token, refresh token gốc (để đặt cookie HttpOnly) và hồ sơ.</summary>
public sealed record AuthSessionResult(
    string AccessToken,
    DateTimeOffset ExpiresAt,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAt,
    AuthUserDto User);

/// <summary>Kết quả xoay vòng phiên đăng nhập.</summary>
public sealed record RefreshSessionResult(
    string AccessToken,
    DateTimeOffset ExpiresAt,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAt);

/// <summary>Dữ liệu đầu vào UC-01 Đăng ký tài khoản Khách hàng.</summary>
public sealed record RegisterCommand(
    string FullName,
    string Phone,
    string Email,
    string Password);

/// <summary>Dữ liệu đầu vào UC-02 Đăng nhập (nhận số điện thoại hoặc email).</summary>
public sealed record LoginCommand(
    string Identifier,
    string Password);
