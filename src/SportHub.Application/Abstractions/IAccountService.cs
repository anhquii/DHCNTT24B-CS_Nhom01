using SportHub.Domain.Enums;
using SportHub.Domain.ValueObjects;

namespace SportHub.Application.Abstractions;

/// <summary>Thông tin tài khoản đăng nhập mà Application cần. Không phụ thuộc ASP.NET Core Identity.</summary>
public record Account(Guid Id, EmailAddress Email, PhoneNumber Phone, UserRole Role);

/// <summary>Kết quả tạo tài khoản; <c>Errors</c> là lỗi chính sách mật khẩu (BR-013).</summary>
public record AccountCreateResult(Account? Account, IReadOnlyList<string> Errors)
{
    public bool Succeeded => Account is not null;
}

/// <summary>Kết quả kiểm mật khẩu có tính khóa tạm (BR-013).</summary>
public enum PasswordCheckResult
{
    Success,
    Failed,
    LockedOut,
}

/// <summary>
/// Cổng vào kho tài khoản đăng nhập (D-04). Infrastructure cài bằng <c>UserManager</c> của Identity;
/// Application chỉ thấy <see cref="Account"/>, không thấy <c>AppUser</c>.
/// </summary>
public interface IAccountService
{
    Task<Account?> FindByIdAsync(Guid id, CancellationToken ct = default);
    Task<Account?> FindByEmailAsync(EmailAddress email, CancellationToken ct = default);
    Task<Account?> FindByPhoneAsync(PhoneNumber phone, CancellationToken ct = default);

    /// <summary>Tạo tài khoản với <paramref name="id"/> cho trước để hồ sơ <c>User</c> dùng cùng Id.</summary>
    Task<AccountCreateResult> CreateAsync(Guid id, EmailAddress email, PhoneNumber phone, string password,
        UserRole role, CancellationToken ct = default);

    /// <summary>Kiểm mật khẩu; sai thì tăng bộ đếm, đủ 05 lần thì khóa 05 phút.</summary>
    Task<PasswordCheckResult> CheckPasswordAsync(Guid accountId, string password, CancellationToken ct = default);

    /// <summary>Đặt lại mật khẩu mới cho tài khoản (dùng trong luồng Quên mật khẩu).</summary>
    Task<IReadOnlyList<string>> ResetPasswordAsync(Guid accountId, string newPassword, CancellationToken ct = default);
}