namespace SportHub.Application.Features.Uc07MyBookings;

/// <summary>Một ô giờ trong hạng mục đơn.</summary>
public sealed record BookingSlotDto(
    short SlotHour,
    int AppliedUnitPrice,
    bool IsActiveSlot);

/// <summary>Một hạng mục sân trong đơn (kèm thông tin cho phép hủy và tiền hoàn dự kiến).</summary>
public sealed record MyBookingItemDto(
    Guid Id,
    int CourtId,
    string CourtName,
    DateTimeOffset StartTime,
    DateTimeOffset EndTime,
    string ItemStatus,
    int Subtotal,
    int PaidAmount,
    int RefundedAmount,
    int RemainingAmount,
    DateTimeOffset? CheckedInAt,
    DateTimeOffset? CancelledAt,
    bool CanCancelOnline,
    int EstimatedRefundAmount,
    IReadOnlyList<BookingSlotDto> Slots);

/// <summary>Chứng từ thanh toán/hoàn tiền của đơn.</summary>
public sealed record BookingTransactionDto(
    Guid Id,
    string TxType,
    int Amount,
    Guid? BookingCourtItemId,
    string? QrReference,
    DateTimeOffset CreatedAt);

/// <summary>Tóm tắt đơn hiển thị ở danh sách Lịch đặt của tôi (UC-07).</summary>
public sealed record MyBookingSummaryDto(
    Guid Id,
    DateOnly PlayDate,
    string AppliedTier,
    string DerivedStatus,
    string CheckInCode,
    bool IsCodeActive,
    string? QrPayload,
    int TotalAmount,
    int PaidAmount,
    int RefundedAmount,
    int ActiveRemainingAmount,
    bool IsFullyPaid,
    DateTimeOffset CreatedAt,
    IReadOnlyList<MyBookingItemDto> Items);

/// <summary>Chi tiết đơn đặt sân kèm lịch sử chứng từ (UC-07).</summary>
public sealed record MyBookingDetailDto(
    Guid Id,
    DateOnly PlayDate,
    string AppliedTier,
    string DerivedStatus,
    string CheckInCode,
    bool IsCodeActive,
    string? QrPayload,
    int TotalAmount,
    int PaidAmount,
    int RefundedAmount,
    int ActiveRemainingAmount,
    bool IsFullyPaid,
    DateTimeOffset CreatedAt,
    IReadOnlyList<MyBookingItemDto> Items,
    IReadOnlyList<BookingTransactionDto> Transactions);
