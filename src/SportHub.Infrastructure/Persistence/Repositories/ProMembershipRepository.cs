using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc06ProMembership;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Kho EF Core cho UC-06 Mua và gia hạn Gói Pro.</summary>
public class ProMembershipRepository : IProMembershipRepository
{
    private readonly SportHubDbContext _db;

    public ProMembershipRepository(SportHubDbContext db) => _db = db;

    public Task<User?> FindUserAsync(Guid userId, CancellationToken ct = default)
        => _db.UserProfiles.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);

    public Task<User?> FindUserForUpdateAsync(Guid userId, CancellationToken ct = default)
        => _db.UserProfiles
            .FromSqlInterpolated($"SELECT * FROM users WHERE id = {userId} FOR UPDATE")
            .SingleOrDefaultAsync(ct);

    public Task<ProPurchaseReceiptDto?> FindReceiptByQrReferenceAsync(
        Guid userId, string qrReference, CancellationToken ct = default)
        => (from tx in _db.PaymentTransactions.AsNoTracking()
            join order in _db.MembershipOrders.AsNoTracking()
                on tx.MembershipOrderId equals order.Id
            where order.UserId == userId
                && tx.TxType == TransactionType.ProPurchase
                && tx.QrReference == qrReference
            select new ProPurchaseReceiptDto(
                order.Id,
                tx.Id,
                order.AmountPaid,
                tx.QrReference!,
                order.PreviousExpiresAt,
                order.NewExpiresAt))
            .FirstOrDefaultAsync(ct);

    public Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default)
        => _db.SystemPricingConfigs.AsNoTracking().OrderBy(c => c.Id).FirstAsync(ct);

    public Task AddMembershipOrderAsync(MembershipOrder order, CancellationToken ct = default)
    {
        _db.MembershipOrders.Add(order);
        return Task.CompletedTask;
    }

    public Task AddPaymentTransactionAsync(PaymentTransaction tx, CancellationToken ct = default)
    {
        _db.PaymentTransactions.Add(tx);
        return Task.CompletedTask;
    }
}
