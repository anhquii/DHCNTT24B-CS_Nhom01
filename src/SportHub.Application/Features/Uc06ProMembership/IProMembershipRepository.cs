using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc06ProMembership;

/// <summary>Kho dữ liệu cho UC-06 Mua và gia hạn Gói Pro.</summary>
public interface IProMembershipRepository
{
    Task<User?> FindUserAsync(Guid userId, CancellationToken ct = default);
    Task<User?> FindUserForUpdateAsync(Guid userId, CancellationToken ct = default);
    Task<ProPurchaseReceiptDto?> FindReceiptByQrReferenceAsync(Guid userId, string qrReference, CancellationToken ct = default);
    Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default);
    Task AddMembershipOrderAsync(MembershipOrder order, CancellationToken ct = default);
    Task AddPaymentTransactionAsync(PaymentTransaction tx, CancellationToken ct = default);
}
