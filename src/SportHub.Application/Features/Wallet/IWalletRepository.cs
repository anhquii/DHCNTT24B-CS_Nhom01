using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Wallet;

public interface IWalletRepository
{
    Task<User?> FindUserForUpdateAsync(Guid userId, CancellationToken ct = default);
    Task<WalletSummaryDto?> GetSummaryAsync(Guid userId, int limit = 50, CancellationToken ct = default);
    Task AddTransactionAsync(WalletTransaction tx, CancellationToken ct = default);
}
