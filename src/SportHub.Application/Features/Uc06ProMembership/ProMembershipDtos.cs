namespace SportHub.Application.Features.Uc06ProMembership;

/// <summary>Thông tin gói thành viên hiện tại của khách hàng.</summary>
public sealed record ProStatusDto(
    string CurrentTier,
    DateTimeOffset? ProExpiresAt,
    int ProPlanPrice,
    int ProDurationDays,
    int NormalPricePro,
    int PeakPricePro);

/// <summary>Thông tin QR mô phỏng trước khi khách xác nhận thanh toán (chưa nâng hạng — FR-008).</summary>
public sealed record ProQrDto(
    string QrReference,
    int Amount,
    int DurationDays,
    string QrPayload,
    DateTimeOffset CreatedAt);

/// <summary>Biên lai sau khi xác nhận mua/gia hạn Gói Pro thành công.</summary>
public sealed record ProPurchaseReceiptDto(
    Guid MembershipOrderId,
    Guid TransactionId,
    int AmountPaid,
    string QrReference,
    DateTimeOffset? PreviousExpiresAt,
    DateTimeOffset NewExpiresAt);
