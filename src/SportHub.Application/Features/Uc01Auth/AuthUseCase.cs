using System.Security.Cryptography;
using System.Text;
using SportHub.Application.Abstractions;
using SportHub.Application.Exceptions;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.ValueObjects;

namespace SportHub.Application.Features.Uc01Auth;

/// <summary>
/// Use case UC-01 (Đăng ký) và UC-02 (Đăng nhập, làm mới phiên, đăng xuất, xem hồ sơ) theo FR-001, BR-013, BR-014.
/// </summary>
public class AuthUseCase
{
    public static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(7);

    // Múi giờ Việt Nam cố định UTC+7, không có giờ mùa hè (chạy giống nhau trên Windows và Linux)
    private static readonly TimeZoneInfo VietnamZone =
        TimeZoneInfo.CreateCustomTimeZone("SE Asia Standard Time", TimeSpan.FromHours(7), "UTC+7", "UTC+7");

    private readonly IAccountService _accounts;
    private readonly IUserProfileRepository _profiles;
    private readonly ITokenService _tokens;
    private readonly IRefreshTokenRepository _refreshTokens;
    private readonly IUnitOfWork _uow;
    private readonly IClock _clock;
    private readonly IEmailSender? _emailSender;
    private readonly IPasswordResetOtpStore? _otpStore;

    public AuthUseCase(
        IAccountService accounts,
        IUserProfileRepository profiles,
        ITokenService tokens,
        IRefreshTokenRepository refreshTokens,
        IUnitOfWork uow,
        IClock clock,
        IEmailSender? emailSender = null,
        IPasswordResetOtpStore? otpStore = null)
    {
        _accounts = accounts;
        _profiles = profiles;
        _tokens = tokens;
        _refreshTokens = refreshTokens;
        _uow = uow;
        _clock = clock;
        _emailSender = emailSender;
        _otpStore = otpStore;
    }

    public async Task<AuthSessionResult> RegisterAsync(RegisterCommand command, CancellationToken ct = default)
    {
        ValidatePasswordPolicy(command.Password);
        var phone = PhoneNumber.Create(command.Phone);
        var email = EmailAddress.Create(command.Email);
        var now = _clock.Now;
        var userId = Guid.NewGuid();
        var profile = new User(userId, command.FullName, now);

        // Kiểm sớm trùng SĐT/email trước khi mở giao dịch; CSDL vẫn là trọng tài cuối
        if (await _accounts.FindByPhoneAsync(phone, ct) is not null
            || await _accounts.FindByEmailAsync(email, ct) is not null)
        {
            throw new AccountAlreadyExistsException();
        }

        await _uow.BeginTransactionAsync(ct);
        try
        {
            var created = await _accounts.CreateAsync(userId, email, phone, command.Password, UserRole.Customer, ct);
            if (!created.Succeeded || created.Account is null)
                throw new DomainException(ErrorCodes.InvalidInput, string.Join(" ", created.Errors));

            await _profiles.AddAsync(profile, ct);

            var access = _tokens.CreateAccessToken(created.Account, now);
            var (rawRefresh, refreshEntity) = IssueRefreshToken(userId, now);
            await _refreshTokens.AddAsync(refreshEntity, ct);

            await _uow.CommitAsync(ct);

            return new AuthSessionResult(
                access.Token,
                access.ExpiresAt,
                rawRefresh,
                refreshEntity.ExpiresAt,
                ToUserDto(created.Account, profile, now));
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<AuthSessionResult> LoginAsync(LoginCommand command, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(command.Identifier) || string.IsNullOrEmpty(command.Password))
            throw new DomainException(ErrorCodes.InvalidCredentials);

        Account? account = null;
        if (PhoneNumber.TryCreate(command.Identifier, out var phone))
            account = await _accounts.FindByPhoneAsync(phone, ct);
        else if (EmailAddress.TryCreate(command.Identifier, out var email))
            account = await _accounts.FindByEmailAsync(email, ct);

        if (account is null)
            throw new DomainException(ErrorCodes.InvalidCredentials);

        var check = await _accounts.CheckPasswordAsync(account.Id, command.Password, ct);
        if (check == PasswordCheckResult.LockedOut)
            throw new DomainException(ErrorCodes.AccountLockedOut);
        if (check != PasswordCheckResult.Success)
            throw new DomainException(ErrorCodes.InvalidCredentials);

        var profile = await _profiles.FindByIdAsync(account.Id, ct)
            ?? throw new DomainException(ErrorCodes.InvalidCredentials);

        var now = _clock.Now;
        var access = _tokens.CreateAccessToken(account, now);
        var (rawRefresh, refreshEntity) = IssueRefreshToken(account.Id, now);

        await _uow.BeginTransactionAsync(ct);
        try
        {
            await _refreshTokens.AddAsync(refreshEntity, ct);
            await _uow.CommitAsync(ct);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }

        return new AuthSessionResult(
            access.Token,
            access.ExpiresAt,
            rawRefresh,
            refreshEntity.ExpiresAt,
            ToUserDto(account, profile, now));
    }

    public async Task<RefreshSessionResult> RefreshAsync(string? rawRefreshToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken))
            throw new DomainException(ErrorCodes.SessionExpired);

        var now = _clock.Now;
        var hash = HashToken(rawRefreshToken);

        await _uow.BeginTransactionAsync(ct);
        try
        {
            // Khóa dòng FOR UPDATE để hai yêu cầu làm mới đồng thời không cùng xoay vòng thành công (BR-014)
            var existing = await _refreshTokens.FindByHashForUpdateAsync(hash, ct);
            if (existing is null)
            {
                await _uow.RollbackAsync(ct);
                throw new DomainException(ErrorCodes.SessionExpired);
            }

            if (existing.IsRevoked)
            {
                // Phát hiện tái sử dụng token đã thu hồi: thu hồi toàn bộ phiên còn hiệu lực của tài khoản
                var activeTokens = await _refreshTokens.ListActiveByUserAsync(existing.UserId, now, ct);
                foreach (var token in activeTokens) token.Revoke(now);
                await _uow.CommitAsync(ct);
                throw new DomainException(ErrorCodes.SessionExpired);
            }

            if (!existing.IsActive(now))
            {
                await _uow.RollbackAsync(ct);
                throw new DomainException(ErrorCodes.SessionExpired);
            }

            var account = await _accounts.FindByIdAsync(existing.UserId, ct);
            if (account is null)
            {
                await _uow.RollbackAsync(ct);
                throw new DomainException(ErrorCodes.SessionExpired);
            }

            var access = _tokens.CreateAccessToken(account, now);
            var (newRawRefresh, newRefreshEntity) = IssueRefreshToken(account.Id, now);
            existing.Revoke(now, newRefreshEntity.Id);
            await _refreshTokens.AddAsync(newRefreshEntity, ct);

            await _uow.CommitAsync(ct);

            return new RefreshSessionResult(
                access.Token,
                access.ExpiresAt,
                newRawRefresh,
                newRefreshEntity.ExpiresAt);
        }
        catch (DomainException)
        {
            throw;
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    public async Task LogoutAsync(string? rawRefreshToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken)) return;

        var now = _clock.Now;
        var hash = HashToken(rawRefreshToken);

        await _uow.BeginTransactionAsync(ct);
        try
        {
            var existing = await _refreshTokens.FindByHashForUpdateAsync(hash, ct);
            if (existing is not null && !existing.IsRevoked)
                existing.Revoke(now);

            await _uow.CommitAsync(ct);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<AuthUserDto> GetMeAsync(Guid userId, CancellationToken ct = default)
    {
        var account = await _accounts.FindByIdAsync(userId, ct);
        var profile = await _profiles.FindByIdAsync(userId, ct);
        if (account is null || profile is null)
            throw new DomainException(ErrorCodes.SessionExpired);

        return ToUserDto(account, profile, _clock.Now);
    }

    public async Task RequestPasswordResetAsync(string rawEmail, CancellationToken ct = default)
    {
        if (_emailSender is null || _otpStore is null)
            throw new InvalidOperationException("Chưa cấu hình dịch vụ gửi email khôi phục mật khẩu.");

        var email = EmailAddress.Create(rawEmail);
        var account = await _accounts.FindByEmailAsync(email, ct);
        if (account is null)
            throw new DomainException(ErrorCodes.InvalidInput, "Email này chưa được đăng ký tài khoản trong hệ thống.");

        var profile = await _profiles.FindByIdAsync(account.Id, ct);
        var fullName = profile?.FullName ?? "bạn";
        var otp = _otpStore.IssueOtp(email.Value, _clock.Now, TimeSpan.FromMinutes(10));

        var html = $"""
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 14px; background: #ffffff;">
              <h2 style="color: #0e7c47; margin: 0 0 12px;">SportHub — Khôi phục mật khẩu</h2>
              <p style="color: #334155; font-size: 15px; line-height: 1.6;">Xin chào <strong>{System.Net.WebUtility.HtmlEncode(fullName)}</strong>,</p>
              <p style="color: #334155; font-size: 15px; line-height: 1.6;">Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản SportHub. Mã xác thực OTP của bạn là:</p>
              <div style="margin: 20px 0; padding: 16px; text-align: center; background: #ecfdf5; border: 1px dashed #10b981; border-radius: 10px;">
                <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #065f46;">{otp}</span>
              </div>
              <p style="color: #64748b; font-size: 13px;">Mã OTP có hiệu lực trong <strong>10 phút</strong> và chỉ dùng 1 lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
            </div>
            """;

        await _emailSender.SendAsync(email.Value, "[SportHub] Mã OTP đặt lại mật khẩu", html, ct);
    }

    public async Task ResetPasswordAsync(string rawEmail, string otp, string newPassword, CancellationToken ct = default)
    {
        if (_otpStore is null)
            throw new InvalidOperationException("Chưa cấu hình dịch vụ khôi phục mật khẩu.");

        ValidatePasswordPolicy(newPassword);
        var email = EmailAddress.Create(rawEmail);
        var account = await _accounts.FindByEmailAsync(email, ct);
        if (account is null)
            throw new DomainException(ErrorCodes.InvalidInput, "Email này chưa được đăng ký tài khoản trong hệ thống.");

        if (!_otpStore.VerifyAndConsume(email.Value, otp, _clock.Now))
            throw new DomainException(ErrorCodes.InvalidInput, "Mã OTP không đúng hoặc đã hết hạn.");

        var errors = await _accounts.ResetPasswordAsync(account.Id, newPassword, ct);
        if (errors.Count > 0)
            throw new DomainException(ErrorCodes.InvalidInput, string.Join(" ", errors));
    }

    /// <summary>Kiểm chính sách mật khẩu BR-013: 8–64 ký tự, có ít nhất 1 chữ cái và 1 chữ số.</summary>
    public static void ValidatePasswordPolicy(string? password)
    {
        if (string.IsNullOrEmpty(password)
            || password.Length is < 8 or > 64
            || !password.Any(char.IsLetter)
            || !password.Any(char.IsAsciiDigit))
        {
            throw new DomainException(ErrorCodes.InvalidInput,
                "Mật khẩu phải từ 8 đến 64 ký tự, gồm ít nhất 1 chữ cái và 1 chữ số.");
        }
    }

    public static string HashToken(string rawToken)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return Convert.ToHexStringLower(bytes);
    }

    private static (string RawToken, RefreshToken Entity) IssueRefreshToken(Guid userId, DateTimeOffset now)
    {
        var raw = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
        var entity = RefreshToken.Issue(userId, HashToken(raw), now, RefreshTokenLifetime);
        return (raw, entity);
    }

    private static AuthUserDto ToUserDto(Account account, User profile, DateTimeOffset now)
    {
        var todayVn = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, VietnamZone).DateTime);
        var tier = profile.TierOn(todayVn, VietnamZone);
        return new AuthUserDto(
            account.Id,
            profile.FullName,
            account.Email.Value,
            account.Phone.Value,
            account.Role == UserRole.Owner ? "OWNER" : "CUSTOMER",
            tier == MembershipTier.Pro ? "PRO" : "FREE",
            profile.ProExpiresAt);
    }
}
