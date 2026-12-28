using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc01Auth;
using SportHub.Domain.Errors;

namespace SportHub.Api.Features.Uc01Auth;

/// <summary>UC-01 Đăng ký &amp; UC-02 Đăng nhập, làm mới phiên, đăng xuất, xem hồ sơ (FR-001, BR-013, BR-014).</summary>
[Route("api/auth")]
public class AuthController : ApiControllerBase
{
    public const string RefreshCookieName = "sporthub_refresh";

    private readonly AuthUseCase _auth;

    public AuthController(AuthUseCase auth) => _auth = auth;

    /// <summary>UC-01: Đăng ký tài khoản Khách hàng mới và cấp phiên đăng nhập.</summary>
    [AllowAnonymous]
    [HttpPost("register")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var result = await _auth.RegisterAsync(
            new RegisterCommand(request.FullName, request.Phone, request.Email, request.Password), ct);
        SetRefreshCookie(result.RefreshToken, result.RefreshTokenExpiresAt);
        return StatusCode(StatusCodes.Status201Created, new AuthResponse(result.AccessToken, result.ExpiresAt, result.User));
    }

    /// <summary>UC-02: Đăng nhập bằng số điện thoại hoặc email; cấp JWT 15 phút và refresh cookie HttpOnly.</summary>
    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status423Locked, "application/problem+json")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var result = await _auth.LoginAsync(new LoginCommand(request.Identifier, request.Password), ct);
        SetRefreshCookie(result.RefreshToken, result.RefreshTokenExpiresAt);
        return Ok(new AuthResponse(result.AccessToken, result.ExpiresAt, result.User));
    }

    /// <summary>Làm mới access token bằng refresh token trong cookie HttpOnly (xoay vòng token).</summary>
    [AllowAnonymous]
    [HttpPost("refresh")]
    [ProducesResponseType<RefreshResponse>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Refresh(CancellationToken ct)
    {
        Request.Cookies.TryGetValue(RefreshCookieName, out var rawToken);
        try
        {
            var result = await _auth.RefreshAsync(rawToken, ct);
            SetRefreshCookie(result.RefreshToken, result.RefreshTokenExpiresAt);
            return Ok(new RefreshResponse(result.AccessToken, result.ExpiresAt));
        }
        catch (DomainException)
        {
            ClearRefreshCookie();
            throw;
        }
    }

    /// <summary>Đăng xuất: thu hồi refresh token hiện tại và xóa cookie.</summary>
    [AllowAnonymous]
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        if (Request.Cookies.TryGetValue(RefreshCookieName, out var rawToken))
            await _auth.LogoutAsync(rawToken, ct);

        ClearRefreshCookie();
        return NoContent();
    }

    /// <summary>Xem hồ sơ người dùng đang đăng nhập (vai trò và gói hiện tại).</summary>
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType<AuthUserDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        var sub = User.FindFirstValue("sub");
        if (!Guid.TryParse(sub, out var userId))
            throw new DomainException(ErrorCodes.SessionExpired);

        var profile = await _auth.GetMeAsync(userId, ct);
        return Ok(profile);
    }

    /// <summary>Gửi mã OTP 6 chữ số đặt lại mật khẩu về Gmail đã đăng ký.</summary>
    [AllowAnonymous]
    [HttpPost("forgot-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
    {
        await _auth.RequestPasswordResetAsync(request.Email, ct);
        return Ok(new { message = "Đã gửi mã OTP 6 chữ số đến email của bạn. Vui lòng kiểm tra hộp thư (kể cả Spam)." });
    }

    /// <summary>Xác thực mã OTP và cập nhật mật khẩu mới xuống PostgreSQL.</summary>
    [AllowAnonymous]
    [HttpPost("reset-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
    {
        await _auth.ResetPasswordAsync(request.Email, request.Otp, request.NewPassword, ct);
        return Ok(new { message = "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới." });
    }

    private void SetRefreshCookie(string token, DateTimeOffset expiresAt)
    {
        Response.Cookies.Append(RefreshCookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = Request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/api/auth",
            Expires = expiresAt,
        });
    }

    private void ClearRefreshCookie()
    {
        Response.Cookies.Delete(RefreshCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = Request.IsHttps,
            SameSite = SameSiteMode.Lax,
            Path = "/api/auth",
        });
    }
}

public sealed record RegisterRequest(
    [Required(ErrorMessage = "Vui lòng nhập họ tên.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Họ tên phải từ 2 đến 100 ký tự.")]
    string FullName,

    [Required(ErrorMessage = "Vui lòng nhập số điện thoại.")]
    string Phone,

    [Required(ErrorMessage = "Vui lòng nhập email.")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng.")]
    [MaxLength(254, ErrorMessage = "Email tối đa 254 ký tự.")]
    string Email,

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu.")]
    [StringLength(64, MinimumLength = 8, ErrorMessage = "Mật khẩu phải từ 8 đến 64 ký tự.")]
    string Password);

public sealed record LoginRequest(
    [Required(ErrorMessage = "Vui lòng nhập email hoặc số điện thoại.")]
    string Identifier,

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu.")]
    string Password);

public sealed record AuthResponse(string AccessToken, DateTimeOffset ExpiresAt, AuthUserDto User);

public sealed record RefreshResponse(string AccessToken, DateTimeOffset ExpiresAt);

public sealed record ForgotPasswordRequest(
    [Required(ErrorMessage = "Vui lòng nhập email.")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng.")]
    string Email);

public sealed record ResetPasswordRequest(
    [Required(ErrorMessage = "Vui lòng nhập email.")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng.")]
    string Email,

    [Required(ErrorMessage = "Vui lòng nhập mã OTP 6 chữ số.")]
    [StringLength(6, MinimumLength = 6, ErrorMessage = "Mã OTP gồm đúng 6 chữ số.")]
    string Otp,

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu mới.")]
    [StringLength(64, MinimumLength = 8, ErrorMessage = "Mật khẩu phải từ 8 đến 64 ký tự.")]
    string NewPassword);
