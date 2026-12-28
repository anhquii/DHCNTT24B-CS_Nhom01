namespace SportHub.Domain.Enums;

/// <summary>Loại biến động trên Thẻ số dư SportHub.</summary>
public enum WalletTransactionType
{
    /// <summary>Cộng tiền hoàn khi hủy đặt sân (UC-08).</summary>
    RefundCredit,

    /// <summary>Trừ tiền khi dùng Thẻ số dư mua/gia hạn Gói Pro (UC-06).</summary>
    ProPayment,

    /// <summary>Trừ tiền khi dùng Thẻ số dư đặt sân.</summary>
    BookingPayment,
}
