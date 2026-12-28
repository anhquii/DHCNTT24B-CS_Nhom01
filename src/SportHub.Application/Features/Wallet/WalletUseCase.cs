using SportHub.Domain.Errors;

namespace SportHub.Application.Features.Wallet;

/// <summary>Xem số dư Thẻ SportHub và lịch sử biến động cộng/trừ tiền.</summary>
public class WalletUseCase
{
    private readonly IWalletRepository _repo;

    public WalletUseCase(IWalletRepository repo) => _repo = repo;

    public async Task<WalletSummaryDto> GetMyWalletAsync(Guid userId, CancellationToken ct = default)
        => await _repo.GetSummaryAsync(userId, 50, ct)
            ?? throw new DomainException(ErrorCodes.SessionExpired);
}
