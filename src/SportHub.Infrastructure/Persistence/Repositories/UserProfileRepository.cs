using Microsoft.EntityFrameworkCore;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Kho hồ sơ người dùng nghiệp vụ (bảng <c>users</c>).</summary>
public class UserProfileRepository : IUserProfileRepository
{
    private readonly SportHubDbContext _db;

    public UserProfileRepository(SportHubDbContext db) => _db = db;

    public Task<User?> FindByIdAsync(Guid id, CancellationToken ct = default)
        => _db.UserProfiles.FirstOrDefaultAsync(u => u.Id == id, ct);

    public Task AddAsync(User user, CancellationToken ct = default)
    {
        _db.UserProfiles.Add(user);
        return Task.CompletedTask;
    }
}
