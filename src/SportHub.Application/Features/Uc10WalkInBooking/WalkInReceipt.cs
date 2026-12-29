namespace SportHub.Application.Features.Uc10WalkInBooking;

/// <summary>Đơn tại quầy vừa tạo. <c>AppliedTier</c> là FREE hoặc PRO.</summary>
public sealed record WalkInReceipt(
    Guid OrderId, string CheckInCode, string QrPayload, string AppliedTier,
    int TotalAmount, int PaidAmount, int RemainingAmount, IReadOnlyList<WalkInReceiptItem> Items);

/// <summary><c>ItemStatus</c>: CHECKED_IN khi khách nhận sân luôn, ngược lại CONFIRMED.</summary>
public sealed record WalkInReceiptItem(
    Guid ItemId, int CourtId, DateTimeOffset StartTime, DateTimeOffset EndTime, int Subtotal, string ItemStatus);
