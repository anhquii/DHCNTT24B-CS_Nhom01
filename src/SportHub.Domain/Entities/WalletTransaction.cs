using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Domain.Entities;

/// <summary>Bút toán ghi nhận biến động số dư Thẻ SportHub (append-only).</summary>
public class WalletTransaction
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public WalletTransactionType Type { get; private set; }
    public int Amount { get; private set; }
    public int BalanceAfter { get; private set; }
    public string? ReferenceId { get; private set; }
    public string Note { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; private set; }

    private WalletTransaction() { }

    public WalletTransaction(
        Guid userId,
        WalletTransactionType type,
        int amount,
        int balanceAfter,
        string? referenceId,
        string note,
        DateTimeOffset createdAt)
    {
        if (amount <= 0)
            throw new DomainException(ErrorCodes.InvalidInput, "Số tiền giao dịch ví phải lớn hơn 0.");
        if (balanceAfter < 0)
            throw new DomainException(ErrorCodes.InvalidInput, "Số dư sau giao dịch không được âm.");

        Id = Guid.NewGuid();
        UserId = userId;
        Type = type;
        Amount = amount;
        BalanceAfter = balanceAfter;
        ReferenceId = referenceId;
        Note = string.IsNullOrWhiteSpace(note) ? "Giao dịch Thẻ số dư SportHub" : note.Trim();
        CreatedAt = createdAt;
    }
}
