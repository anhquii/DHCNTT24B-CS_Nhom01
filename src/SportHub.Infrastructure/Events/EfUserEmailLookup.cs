using Microsoft.EntityFrameworkCore;
using SportHub.Application.Abstractions;
using SportHub.Infrastructure.Persistence;

namespace SportHub.Infrastructure.Events;

/// <summary>Tra cứu email từ bảng tài khoản Identity và họ tên từ hồ sơ khách hàng.</summary>
public sealed class EfUserEmailLookup : IUserEmailLookup
{
    private readonly SportHubDbContext _db;

    public EfUserEmailLookup(SportHubDbContext db) => _db = db;

    public async Task<(string? Email, string? FullName)> FindContactAsync(Guid userId, CancellationToken ct = default)
    {
        var email = await _db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.Email)
            .FirstOrDefaultAsync(ct);

        var fullName = await _db.UserProfiles.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => u.FullName)
            .FirstOrDefaultAsync(ct);

        return (email, fullName);
    }
}
