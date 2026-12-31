namespace SportHub.Application.Features.Uc06ProMembership;

/// <summary>Thông tin gói thành viên hiện tại của khách hàng.</summary>
public sealed record ProStatusDto(
    string CurrentTier,
    DateTimeOffset? ProExpiresAt,
    int ProPlanPrice,
    int ProDurationDays,
    int NormalPricePro,
    int PeakPricePro);

/// <summary>Thông tin QR mô phỏng (kèm đường dẫn VietQR thử nghiệm nếu có) trước khi khách xác nhận thanh toán (FR-008).</summary>
public sealed record ProQrDto(
    string QrReference,
    int Amount,
    int DurationDays,
    string QrPayload,
    DateTimeOffset CreatedAt,
    string? VietQrUrl = null,
    string PaymentMode = "Simulated");

/// <summary>Biên lai sau khi xác nhận mua/gia hạn Gói Pro thành công.</summary>
public sealed record ProPurchaseReceiptDto(
    Guid MembershipOrderId,
    Guid TransactionId,
    int AmountPaid,
    string QrReference,
    DateTimeOffset? PreviousExpiresAt,
    DateTimeOffset NewExpiresAt);
