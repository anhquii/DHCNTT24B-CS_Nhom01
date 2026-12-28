using System.ComponentModel.DataAnnotations;

namespace SportHub.Api.Features.Uc04BookOnline;

/// <summary>Đơn khách đang chọn trên lưới giờ.</summary>
public sealed record ValidateBookingRequest(
    [Required] DateOnly? PlayDate,
    [Required, MinLength(1), MaxLength(6)] IReadOnlyList<CourtSelectionRequest> Items);

/// <summary>Các ô giờ trên một sân; <c>slotHours</c> là giờ bắt đầu, ví dụ [18, 19] là 18:00–20:00.</summary>
public sealed record CourtSelectionRequest(
    int CourtId,
    [Required, MinLength(1), MaxLength(24)] IReadOnlyList<int> SlotHours);
