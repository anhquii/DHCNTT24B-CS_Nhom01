using Microsoft.EntityFrameworkCore;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Kho refresh token dùng EF Core + PostgreSQL; hỗ trợ khóa dòng <c>FOR UPDATE</c> khi xoay vòng.</summary>
public class RefreshTokenRepository : IRefreshTokenRepository
{
    private readonly SportHubDbContext _db;

    public RefreshTokenRepository(SportHubDbContext db) => _db = db;

    public Task<RefreshToken?> FindByHashForUpdateAsync(string tokenHash, CancellationToken ct = default)
        => _db.RefreshTokens
            .FromSqlInterpolated($"SELECT * FROM refresh_token WHERE token_hash = {tokenHash} FOR UPDATE")
            .SingleOrDefaultAsync(ct);

    public Task AddAsync(RefreshToken token, CancellationToken ct = default)
    {
        _db.RefreshTokens.Add(token);
        return Task.CompletedTask;
    }

    public async Task<IReadOnlyList<RefreshToken>> ListActiveByUserAsync(Guid userId, DateTimeOffset now, CancellationToken ct = default)
        => await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null && t.ExpiresAt > now)
            .ToListAsync(ct);
}
