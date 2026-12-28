using System.ComponentModel.DataAnnotations;
using SportHub.Api.Features.Uc04BookOnline;

namespace SportHub.Api.Features.Uc05QrPayment;

/// <summary>
/// Đơn khách đang chọn và cách trả tiền. Gửi y hệt cho cả tạo QR lẫn xác nhận, vì máy chủ không lưu đơn chưa trả.
/// <c>payInFull</c>: true là trả 100%, false là cọc 20%.
/// </summary>
public sealed record BookingPaymentRequest(
    [Required] DateOnly? PlayDate,
    [Required, MinLength(1), MaxLength(6)] IReadOnlyList<CourtSelectionRequest> Items,
    [Required] bool? PayInFull);
