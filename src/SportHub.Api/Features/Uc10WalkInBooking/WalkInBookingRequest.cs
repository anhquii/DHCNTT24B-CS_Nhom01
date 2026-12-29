using System.ComponentModel.DataAnnotations;
using SportHub.Api.Features.Uc04BookOnline;

namespace SportHub.Api.Features.Uc10WalkInBooking;

/// <summary>Đơn Chủ sân tạo tại quầy. Tên và số điện thoại có thể bỏ trống; số khớp khách Pro thì áp giá Pro.</summary>
public sealed record WalkInBookingRequest(
    [MaxLength(100)] string? WalkInName,
    [MaxLength(20)] string? WalkInPhone,
    [Required] DateOnly? PlayDate,
    [Required, MinLength(1), MaxLength(6)] IReadOnlyList<CourtSelectionRequest> Items,
    [Required] bool? PayInFull);
