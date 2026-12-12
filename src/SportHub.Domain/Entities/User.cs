using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Domain.Entities;

/// <summary>
/// Hồ sơ nghiệp vụ của Khách hàng hoặc Chủ sân (FR-001). Bảng <c>users</c>.
/// Không chứa dữ liệu đăng nhập: email, số điện thoại, mật khẩu, vai trò nằm ở tài khoản
/// do ASP.NET Core Identity quản lý (Infrastructure), cùng <see cref="Id"/> (D-04).
/// </summary>
public class User
{
    public Guid Id { get; private set; }
    public string FullName { get; private set; } = string.Empty;

    /// <summary>Rỗng hoặc đã qua thì là Gói Thường (BR-005).</summary>
    public DateTimeOffset? ProExpiresAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    private User() { }

    /// <param name="id">Lấy đúng <c>Id</c> của tài khoản đăng nhập vừa tạo.</param>
    public User(Guid id, string fullName, DateTimeOffset createdAt)
    {
        var name = fullName?.Trim() ?? string.Empty;
        if (name.Length is < 2 or > 100)
            throw new DomainException(ErrorCodes.InvalidInput, "Họ tên phải từ 2 đến 100 ký tự.");

        Id = id;
        FullName = name;
        CreatedAt = createdAt;
    }

    /// <summary>Gói áp dụng cho ngày chơi (BR-005): Pro khi <c>PlayDate ≤ ProExpiresAt</c>.</summary>
    public MembershipTier TierOn(DateOnly playDate, TimeZoneInfo vietnamZone)
    {
        if (ProExpiresAt is null) return MembershipTier.Free;
        var expiresLocal = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(ProExpiresAt.Value, vietnamZone).DateTime);
        return playDate <= expiresLocal ? MembershipTier.Pro : MembershipTier.Free;
    }
}