using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SportHub.Application.Abstractions;
using SportHub.Application.Exceptions;
using SportHub.Domain.Enums;
using SportHub.Domain.ValueObjects;
using SportHub.Infrastructure.Persistence.Configurations;

namespace SportHub.Infrastructure.Identity;

/// <summary>
/// Cài đặt <see cref="IAccountService"/> bằng ASP.NET Core Identity (<c>UserManager&lt;AppUser&gt;</c>).
/// Chịu trách nhiệm ánh xạ <see cref="AppUser"/> sang <see cref="Account"/> và đổi lỗi trùng email/SĐT sang <see cref="AccountAlreadyExistsException"/>.
/// </summary>
public class AccountService : IAccountService
{
    private const string CustomerRole = "CUSTOMER";
    private const string OwnerRole = "OWNER";

    private readonly UserManager<AppUser> _users;

    public AccountService(UserManager<AppUser> users) => _users = users;

    public async Task<Account?> FindByIdAsync(Guid id, CancellationToken ct = default)
    {
        var appUser = await _users.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, ct);
        return appUser is null ? null : await ToAccountAsync(appUser);
    }

    public async Task<Account?> FindByEmailAsync(EmailAddress email, CancellationToken ct = default)
    {
        var normalized = _users.NormalizeEmail(email.Value);
        var appUser = await _users.Users.AsNoTracking().FirstOrDefaultAsync(u => u.NormalizedEmail == normalized, ct);
        return appUser is null ? null : await ToAccountAsync(appUser);
    }

    public async Task<Account?> FindByPhoneAsync(PhoneNumber phone, CancellationToken ct = default)
    {
        var appUser = await _users.Users.AsNoTracking().FirstOrDefaultAsync(u => u.PhoneNumber == phone.Value, ct);
        return appUser is null ? null : await ToAccountAsync(appUser);
    }

    public async Task<AccountCreateResult> CreateAsync(Guid id, EmailAddress email, PhoneNumber phone, string password,
        UserRole role, CancellationToken ct = default)
    {
        var appUser = new AppUser
        {
            Id = id,
            UserName = phone.Value,
            PhoneNumber = phone.Value,
            Email = email.Value,
        };

        IdentityResult created;
        try
        {
            created = await _users.CreateAsync(appUser, password);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg
            && pg.ConstraintName is AccountConfiguration.EmailIndex or AccountConfiguration.PhoneIndex or "ux_account_user_name")
        {
            throw new AccountAlreadyExistsException();
        }

        if (!created.Succeeded)
        {
            // Identity tự kiểm trùng email/username trước khi ghi xuống CSDL
            if (created.Errors.Any(e => e.Code is "DuplicateEmail" or "DuplicateUserName"))
                throw new AccountAlreadyExistsException();

            return new AccountCreateResult(null, created.Errors.Select(e => e.Description).ToList());
        }

        var roleName = role == UserRole.Owner ? OwnerRole : CustomerRole;
        var addedRole = await _users.AddToRoleAsync(appUser, roleName);
        if (!addedRole.Succeeded)
            return new AccountCreateResult(null, addedRole.Errors.Select(e => e.Description).ToList());

        return new AccountCreateResult(new Account(id, email, phone, role), []);
    }

    public async Task<PasswordCheckResult> CheckPasswordAsync(Guid accountId, string password, CancellationToken ct = default)
    {
        var appUser = await _users.FindByIdAsync(accountId.ToString());
        if (appUser is null) return PasswordCheckResult.Failed;

        if (await _users.IsLockedOutAsync(appUser))
            return PasswordCheckResult.LockedOut;

        if (await _users.CheckPasswordAsync(appUser, password))
        {
            await _users.ResetAccessFailedCountAsync(appUser);
            return PasswordCheckResult.Success;
        }

        // Sai mật khẩu: tăng bộ đếm, đủ 5 lần liên tiếp Identity tự khóa 5 phút (BR-013)
        await _users.AccessFailedAsync(appUser);
        return await _users.IsLockedOutAsync(appUser)
            ? PasswordCheckResult.LockedOut
            : PasswordCheckResult.Failed;
    }

    public async Task<IReadOnlyList<string>> ResetPasswordAsync(Guid accountId, string newPassword, CancellationToken ct = default)
    {
        var appUser = await _users.FindByIdAsync(accountId.ToString());
        if (appUser is null) return ["Không tìm thấy tài khoản."];

        // Kiểm chính sách mật khẩu trước khi xóa mật khẩu cũ
        foreach (var validator in _users.PasswordValidators)
        {
            var check = await validator.ValidateAsync(_users, appUser, newPassword);
            if (!check.Succeeded)
                return check.Errors.Select(e => e.Description).ToList();
        }

        var removed = await _users.RemovePasswordAsync(appUser);
        if (!removed.Succeeded)
            return removed.Errors.Select(e => e.Description).ToList();

        var added = await _users.AddPasswordAsync(appUser, newPassword);
        if (!added.Succeeded)
            return added.Errors.Select(e => e.Description).ToList();

        // Mở khóa tạm (nếu trước đó nhập sai 5 lần) và đặt lại bộ đếm
        await _users.SetLockoutEndDateAsync(appUser, null);
        await _users.ResetAccessFailedCountAsync(appUser);
        return [];
    }

    private async Task<Account> ToAccountAsync(AppUser appUser)
    {
        var roles = await _users.GetRolesAsync(appUser);
        var role = roles.Contains(OwnerRole, StringComparer.OrdinalIgnoreCase)
            ? UserRole.Owner
            : UserRole.Customer;

        return new Account(
            appUser.Id,
            EmailAddress.Create(appUser.Email),
            PhoneNumber.Create(appUser.PhoneNumber),
            role);
    }
}
