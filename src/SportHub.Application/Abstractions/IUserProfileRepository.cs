using SportHub.Domain.Entities;

namespace SportHub.Application.Abstractions;

/// <summary>Kho hồ sơ người dùng nghiệp vụ (bảng <c>users</c>).</summary>
public interface IUserProfileRepository
{
    Task<User?> FindByIdAsync(Guid id, CancellationToken ct = default);
    Task AddAsync(User user, CancellationToken ct = default);
}
