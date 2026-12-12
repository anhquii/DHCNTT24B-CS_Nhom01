using SportHub.Domain.Enums;

namespace SportHub.Domain.Entities;

/// <summary>Chứng từ thanh toán, chỉ thêm, không sửa, không xóa (trigger chặn ở CSDL).</summary>
public class PaymentTransaction
{
    public Guid Id { get; private set; }
    public Guid? BookingOrderId { get; private set; }
    public Guid? BookingCourtItemId { get; private set; }
    public Guid? MembershipOrderId { get; private set; }
    public TransactionType TxType { get; private set; }
    public int Amount { get; private set; }
    public string? QrReference { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    private PaymentTransaction() { }

    public PaymentTransaction(
        TransactionType txType, int amount, DateTimeOffset createdAt,
        Guid? bookingOrderId = null, Guid? bookingCourtItemId = null,
        Guid? membershipOrderId = null, string? qrReference = null)
    {
        Id = Guid.NewGuid();
        TxType = txType;
        Amount = amount;
        CreatedAt = createdAt;
        BookingOrderId = bookingOrderId;
        BookingCourtItemId = bookingCourtItemId;
        MembershipOrderId = membershipOrderId;
        QrReference = qrReference;
    }
}