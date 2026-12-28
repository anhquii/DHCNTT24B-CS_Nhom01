using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Wallet;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;

namespace SportHub.Infrastructure.Persistence.Repositories;

public class WalletRepository : IWalletRepository
{
    private readonly SportHubDbContext _db;

    public WalletRepository(SportHubDbContext db) => _db = db;

    public Task<User?> FindUserForUpdateAsync(Guid userId, CancellationToken ct = default)
        => _db.UserProfiles.FirstOrDefaultAsync(u => u.Id == userId, ct);

    public async Task<WalletSummaryDto?> GetSummaryAsync(Guid userId, int limit = 50, CancellationToken ct = default)
    {
        var user = await _db.UserProfiles
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.WalletBalance })
            .FirstOrDefaultAsync(ct);

        if (user is null) return null;

        var txs = await _db.WalletTransactions
            .AsNoTracking()
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.CreatedAt)
            .Take(limit)
            .ToListAsync(ct);

        var items = txs.Select(t => new WalletTransactionDto(
            t.Id,
            ToUpperSnake(t.Type),
            t.Amount,
            t.BalanceAfter,
            t.ReferenceId,
            t.Note,
            t.CreatedAt)).ToList();

        return new WalletSummaryDto(user.WalletBalance, items);
    }

    public Task AddTransactionAsync(WalletTransaction tx, CancellationToken ct = default)
    {
        _db.WalletTransactions.Add(tx);
        return Task.CompletedTask;
    }

    private static string ToUpperSnake(WalletTransactionType type) => type switch
    {
        WalletTransactionType.RefundCredit => "REFUND_CREDIT",
        WalletTransactionType.ProPayment => "PRO_PAYMENT",
        WalletTransactionType.BookingPayment => "BOOKING_PAYMENT",
        _ => type.ToString().ToUpperInvariant(),
    };
}
