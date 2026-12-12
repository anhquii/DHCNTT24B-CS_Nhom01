namespace SportHub.Domain.Enums;

/// <summary>Loại chứng từ thanh toán (SRS mục 5).</summary>
public enum TransactionType
{
    DepositPay,
    FullPay,
    ProPurchase,
    DepositRefund,
    CounterSettlement
}