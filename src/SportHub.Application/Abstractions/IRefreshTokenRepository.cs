using SportHub.Domain.Entities;

namespace SportHub.Application.Abstractions;

/// <summary>Kho refresh token (BR-014). Chỉ làm việc với bản băm.</summary>
public interface IRefreshTokenRepository
{
    /// <summary>Đọc kèm khóa dòng (<c>FOR UPDATE</c>) để hai yêu cầu làm mới cùng lúc không cùng thành công.</summary>
    Task<RefreshToken?> FindByHashForUpdateAsync(string tokenHash, CancellationToken ct = default);

    Task AddAsync(RefreshToken token, CancellationToken ct = default);

    Task<IReadOnlyList<RefreshToken>> ListActiveByUserAsync(Guid userId, DateTimeOffset now, CancellationToken ct = default);
}