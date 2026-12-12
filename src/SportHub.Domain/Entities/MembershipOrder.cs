namespace SportHub.Domain.Entities;

/// <summary>Lần mua hoặc gia hạn Gói Pro (FR-002).</summary>
public class MembershipOrder
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public int AmountPaid { get; private set; }
    public string PaymentMethod { get; private set; } = string.Empty;
    public DateTimeOffset? PreviousExpiresAt { get; private set; }
    public DateTimeOffset NewExpiresAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    private MembershipOrder() { }

    public MembershipOrder(
        Guid userId, int amountPaid, string paymentMethod,
        DateTimeOffset? previousExpiresAt, DateTimeOffset newExpiresAt, DateTimeOffset createdAt)
    {
        Id = Guid.NewGuid();
        UserId = userId;
        AmountPaid = amountPaid;
        PaymentMethod = paymentMethod;
        PreviousExpiresAt = previousExpiresAt;
        NewExpiresAt = newExpiresAt;
        CreatedAt = createdAt;
    }
}   