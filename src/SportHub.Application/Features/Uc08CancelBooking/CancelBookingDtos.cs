namespace SportHub.Application.Features.Uc08CancelBooking;

/// <summary>Dự kiến hoàn tiền cho một hạng mục trước khi khách xác nhận hủy (FR-007).</summary>
public sealed record CancelItemPreviewDto(
    Guid ItemId,
    int CourtId,
    DateTimeOffset StartTime,
    int PaidAmount,
    int EstimatedRefundAmount,
    int RetainedAmount);

/// <summary>Kết quả xem trước tiền hoàn khi hủy lẻ hoặc hủy cả đơn.</summary>
public sealed record CancelPreviewDto(
    Guid OrderId,
    int TotalPaidAmount,
    int TotalEstimatedRefund,
    int TotalRetainedAmount,
    IReadOnlyList<CancelItemPreviewDto> Items);

/// <summary>Kết quả sau khi hủy hạng mục hoặc hủy cả đơn thành công.</summary>
public sealed record CancelBookingResultDto(
    Guid OrderId,
    IReadOnlyList<Guid> CancelledItemIds,
    int TotalRefundedAmount,
    int ActiveRemainingAmount,
    string DerivedOrderStatus,
    bool IsCodeActive);
