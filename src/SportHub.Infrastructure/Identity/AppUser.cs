using Microsoft.AspNetCore.Identity;

namespace SportHub.Infrastructure.Identity;

/// <summary>
/// Tài khoản đăng nhập do ASP.NET Core Identity quản lý (D-04). Bảng <c>account</c>.
/// <c>UserName</c> và <c>PhoneNumber</c> đều là số điện thoại đã chuẩn hóa; <c>Id</c> trùng <c>User.Id</c>.
/// Chỉ Infrastructure biết lớp này; Application dùng record <c>Account</c>.
/// </summary>
public class AppUser : IdentityUser<Guid>;

/// <summary>Vai trò <c>CUSTOMER</c> hoặc <c>OWNER</c>. Bảng <c>account_role</c>.</summary>
public class AppRole : IdentityRole<Guid>;