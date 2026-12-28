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

    /// <summary>Số dư Thẻ SportHub (VND) nhận tiền hoàn từ hủy sân và dùng thanh toán lại.</summary>
    public int WalletBalance { get; private set; }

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

    /// <summary>
    /// Mua mới hoặc gia hạn Gói Pro (BR-005):
    /// nếu chưa có hoặc đã hết hạn thì tính từ <paramref name="now"/>, còn hạn thì cộng dồn từ <see cref="ProExpiresAt"/>.
    /// </summary>
    public (DateTimeOffset? PreviousExpiresAt, DateTimeOffset NewExpiresAt) ExtendPro(DateTimeOffset now, int durationDays)
    {
        if (durationDays <= 0)
            throw new DomainException(ErrorCodes.InvalidInput, "Thời hạn Gói Pro phải lớn hơn 0 ngày.");

        var previous = ProExpiresAt;
        var baseTime = previous is not null && previous.Value > now ? previous.Value : now;
        var next = baseTime.AddDays(durationDays);
        ProExpiresAt = next;
        return (previous, next);
    }

    /// <summary>Cộng tiền hoàn vào Thẻ số dư SportHub.</summary>
    public int CreditWallet(int amount)
    {
        if (amount <= 0)
            throw new DomainException(ErrorCodes.InvalidInput, "Số tiền cộng vào Thẻ số dư phải lớn hơn 0.");
        WalletBalance += amount;
        return WalletBalance;
    }

    /// <summary>Trừ tiền khi thanh toán bằng Thẻ số dư SportHub.</summary>
    public int DebitWallet(int amount)
    {
        if (amount <= 0)
            throw new DomainException(ErrorCodes.InvalidInput, "Số tiền thanh toán phải lớn hơn 0.");
        if (WalletBalance < amount)
            throw new DomainException(ErrorCodes.InvalidInput, "Số dư Thẻ SportHub không đủ để thanh toán.");
        WalletBalance -= amount;
        return WalletBalance;
    }
}