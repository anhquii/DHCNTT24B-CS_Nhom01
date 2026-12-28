namespace SportHub.Application.Features.Wallet;

/// <summary>Thông tin tổng quan Thẻ số dư SportHub và lịch sử giao dịch.</summary>
public sealed record WalletSummaryDto(
    int Balance,
    IReadOnlyList<WalletTransactionDto> Transactions);

public sealed record WalletTransactionDto(
    Guid Id,
    string Type,
    int Amount,
    int BalanceAfter,
    string? ReferenceId,
    string Note,
    DateTimeOffset CreatedAt);
