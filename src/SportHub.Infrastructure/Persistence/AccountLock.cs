using Microsoft.EntityFrameworkCore;
using SportHub.Application.Abstractions;

namespace SportHub.Infrastructure.Persistence;

/// <summary>Khóa dòng <c>users</c> bằng <c>FOR UPDATE</c>.</summary>
public class AccountLock : IAccountLock
{
    private readonly SportHubDbContext _db;

    public AccountLock(SportHubDbContext db) => _db = db;

    public Task LockAsync(Guid userId, CancellationToken ct = default)
        => _db.Database.ExecuteSqlAsync($"SELECT 1 FROM users WHERE id = {userId} FOR UPDATE", ct);
}
