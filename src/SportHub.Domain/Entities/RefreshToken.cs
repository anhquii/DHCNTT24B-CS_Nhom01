namespace SportHub.Domain.Entities;

/// <summary>
/// Refresh token của một phiên đăng nhập (BR-014). Chỉ lưu bản băm, không lưu chuỗi gốc.
/// Mỗi lần làm mới, token cũ bị thu hồi và trỏ sang token thay thế (xoay vòng).
/// </summary>
public class RefreshToken
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }
    public Guid? ReplacedByTokenId { get; private set; }

    private RefreshToken() { }

    public static RefreshToken Issue(Guid userId, string tokenHash, DateTimeOffset now, TimeSpan lifetime) => new()
    {
        Id = Guid.NewGuid(),
        UserId = userId,
        TokenHash = tokenHash,
        CreatedAt = now,
        ExpiresAt = now + lifetime,
    };

    public bool IsRevoked => RevokedAt is not null;

    /// <summary>Còn dùng được: chưa thu hồi và chưa hết hạn.</summary>
    public bool IsActive(DateTimeOffset now) => !IsRevoked && now < ExpiresAt;

    /// <summary>Thu hồi; gọi lại lần nữa không đổi mốc thu hồi đầu tiên.</summary>
    public void Revoke(DateTimeOffset now, Guid? replacedByTokenId = null)
    {
        if (IsRevoked) return;
        RevokedAt = now;
        ReplacedByTokenId = replacedByTokenId;
    }
}