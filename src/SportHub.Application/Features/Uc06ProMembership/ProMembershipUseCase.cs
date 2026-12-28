using SportHub.Application.Abstractions;
using SportHub.Application.Features.Wallet;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;

namespace SportHub.Application.Features.Uc06ProMembership;

/// <summary>
/// Use case UC-06: Xem trạng thái, tạo QR mô phỏng và xác nhận mua/gia hạn Gói Pro (FR-002, FR-008, BR-005).
/// </summary>
public class ProMembershipUseCase
{
    private static readonly TimeZoneInfo VietnamZone =
        TimeZoneInfo.CreateCustomTimeZone("SE Asia Standard Time", TimeSpan.FromHours(7), "UTC+7", "UTC+7");

    private readonly IProMembershipRepository _repo;
    private readonly IWalletRepository _wallet;
    private readonly IUnitOfWork _uow;
    private readonly IEventPublisher _events;
    private readonly IClock _clock;

    public ProMembershipUseCase(
        IProMembershipRepository repo,
        IWalletRepository wallet,
        IUnitOfWork uow,
        IEventPublisher events,
        IClock clock)
    {
        _repo = repo;
        _wallet = wallet;
        _uow = uow;
        _events = events;
        _clock = clock;
    }

    public async Task<ProStatusDto> GetStatusAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _repo.FindUserAsync(userId, ct)
            ?? throw new DomainException(ErrorCodes.SessionExpired);
        var pricing = await _repo.GetPricingConfigAsync(ct);

        var todayVn = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(_clock.Now, VietnamZone).DateTime);
        var tier = user.TierOn(todayVn, VietnamZone);

        return new ProStatusDto(
            tier == MembershipTier.Pro ? "PRO" : "FREE",
            user.ProExpiresAt,
            pricing.ProPlanPrice,
            pricing.ProDurationDays,
            pricing.NormalPricePro,
            pricing.PeakPricePro);
    }

    /// <summary>Sinh QR mô phỏng; chưa ghi CSDL và chưa nâng hạng nếu khách đóng màn hình (E-SportHub-006).</summary>
    public async Task<ProQrDto> CreateQrAsync(Guid userId, CancellationToken ct = default)
    {
        _ = await _repo.FindUserAsync(userId, ct)
            ?? throw new DomainException(ErrorCodes.SessionExpired);
        var pricing = await _repo.GetPricingConfigAsync(ct);

        var now = _clock.Now;
        var qrRef = $"SPORTHUB-PRO-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
        var qrPayload = $"SPORTHUB|PRO|{qrRef}|{pricing.ProPlanPrice}";

        return new ProQrDto(qrRef, pricing.ProPlanPrice, pricing.ProDurationDays, qrPayload, now);
    }

    /// <summary>Xác nhận thanh toán QR mô phỏng: cộng hạn Gói Pro, lưu đơn + chứng từ + AuditLog trong một giao dịch.</summary>
    public async Task<ProPurchaseReceiptDto> ConfirmPaymentAsync(
        Guid userId, string qrReference, CancellationToken ct = default)
    {
        var cleanRef = qrReference?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanRef) || cleanRef.Length > 64)
            throw new DomainException(ErrorCodes.InvalidInput, "Mã tham chiếu QR không hợp lệ (tối đa 64 ký tự).");

        var now = _clock.Now;

        await _uow.BeginTransactionAsync(ct);
        try
        {
            var user = await _repo.FindUserForUpdateAsync(userId, ct)
                ?? throw new DomainException(ErrorCodes.SessionExpired);

            // Idempotency: sau khi khóa dòng users, nếu QrReference đã có chứng từ thì trả lại biên lai cũ
            var existingReceipt = await _repo.FindReceiptByQrReferenceAsync(userId, cleanRef, ct);
            if (existingReceipt is not null)
            {
                await _uow.CommitAsync(ct);
                return existingReceipt;
            }

            var pricing = await _repo.GetPricingConfigAsync(ct);

            var (previousExpiresAt, newExpiresAt) = user.ExtendPro(now, pricing.ProDurationDays);

            var order = new MembershipOrder(
                userId,
                pricing.ProPlanPrice,
                "QR_SIMULATED",
                previousExpiresAt,
                newExpiresAt,
                now);

            var tx = new PaymentTransaction(
                TransactionType.ProPurchase,
                pricing.ProPlanPrice,
                now,
                membershipOrderId: order.Id,
                qrReference: cleanRef);

            await _repo.AddMembershipOrderAsync(order, ct);
            await _repo.AddPaymentTransactionAsync(tx, ct);

            // Phát sự kiện trước khi commit để AuditLog đi chung giao dịch ACID (file 04 mục 3)
            await _events.PublishAsync(new PaymentRecorded(
                ActorUserId: userId,
                EntityName: "membership_order",
                EntityId: order.Id.ToString(),
                TxType: TransactionType.ProPurchase,
                Amount: pricing.ProPlanPrice,
                QrReference: cleanRef,
                OccurredAt: now), ct);

            await _uow.CommitAsync(ct);

            return new ProPurchaseReceiptDto(
                order.Id,
                tx.Id,
                order.AmountPaid,
                cleanRef,
                previousExpiresAt,
                newExpiresAt);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    /// <summary>Thanh toán mua/gia hạn Gói Pro trực tiếp bằng số dư Thẻ SportHub.</summary>
    public async Task<ProPurchaseReceiptDto> PayWithWalletAsync(Guid userId, CancellationToken ct = default)
    {
        var now = _clock.Now;
        var walletRef = $"SPORTHUB-WALLET-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";

        await _uow.BeginTransactionAsync(ct);
        try
        {
            var user = await _repo.FindUserForUpdateAsync(userId, ct)
                ?? throw new DomainException(ErrorCodes.SessionExpired);
            var pricing = await _repo.GetPricingConfigAsync(ct);

            var balanceAfter = user.DebitWallet(pricing.ProPlanPrice);
            var (previousExpiresAt, newExpiresAt) = user.ExtendPro(now, pricing.ProDurationDays);

            var order = new MembershipOrder(
                userId,
                pricing.ProPlanPrice,
                "WALLET",
                previousExpiresAt,
                newExpiresAt,
                now);

            var tx = new PaymentTransaction(
                TransactionType.ProPurchase,
                pricing.ProPlanPrice,
                now,
                membershipOrderId: order.Id,
                qrReference: walletRef);

            await _repo.AddMembershipOrderAsync(order, ct);
            await _repo.AddPaymentTransactionAsync(tx, ct);
            await _wallet.AddTransactionAsync(new WalletTransaction(
                userId,
                WalletTransactionType.ProPayment,
                pricing.ProPlanPrice,
                balanceAfter,
                order.Id.ToString(),
                $"Thanh toán Gói Pro {pricing.ProDurationDays} ngày bằng Thẻ số dư",
                now), ct);

            await _events.PublishAsync(new PaymentRecorded(
                ActorUserId: userId,
                EntityName: "membership_order",
                EntityId: order.Id.ToString(),
                TxType: TransactionType.ProPurchase,
                Amount: pricing.ProPlanPrice,
                QrReference: walletRef,
                OccurredAt: now), ct);

            await _uow.CommitAsync(ct);

            return new ProPurchaseReceiptDto(
                order.Id,
                tx.Id,
                order.AmountPaid,
                walletRef,
                previousExpiresAt,
                newExpiresAt);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }
}
