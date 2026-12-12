using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc05QrPayment;

/// <summary>UC-05 Thanh toán qua mã QR mô phỏng (FR-005, 008).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/payments/booking")]
public class BookingPaymentController : ApiControllerBase
{
    /// <summary>Sinh QR cọc 20% hoặc trả 100% kèm <c>QrReference</c>.</summary>
    [HttpPost("qr")]
    public IActionResult CreateQr() => NotImplementedYet();

    /// <summary>Xác nhận đã quét: tạo đơn, khóa ô, ghi chứng từ trong một giao dịch.</summary>
    [HttpPost("qr/{qrReference}/confirm")]
    public IActionResult Confirm(string qrReference) => NotImplementedYet();
}
