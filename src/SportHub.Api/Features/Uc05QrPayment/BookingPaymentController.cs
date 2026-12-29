using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Api.Features.Uc04BookOnline;
using SportHub.Application.Features.Uc05QrPayment;

namespace SportHub.Api.Features.Uc05QrPayment;

/// <summary>UC-05 Thanh toán qua mã QR mô phỏng (FR-005, 008).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/payments/booking")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable, "application/problem+json")]
public class BookingPaymentController : ApiControllerBase
{
    private readonly PayBookingUseCase _payBooking;

    public BookingPaymentController(PayBookingUseCase payBooking) => _payBooking = payBooking;

    private Guid UserId => Guid.Parse(User.FindFirstValue("sub")!);

    /// <summary>Sinh QR cọc 20% hoặc trả 100% kèm <c>QrReference</c>.</summary>
    [HttpPost("qr")]
    [ProducesResponseType<BookingQr>(StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingQr>> CreateQr(BookingPaymentRequest request, CancellationToken ct)
        => await _payBooking.CreateQrAsync(UserId, request.PlayDate!.Value,
            CourtSelectionRequest.ToSelections(request.Items), request.PayInFull!.Value, ct);

    /// <summary>Xác nhận đã quét: tạo đơn, khóa ô, ghi chứng từ trong một giao dịch.</summary>
    [HttpPost("qr/{qrReference}/confirm")]
    [ProducesResponseType<BookingReceipt>(StatusCodes.Status200OK)]
    public async Task<ActionResult<BookingReceipt>> Confirm(
        string qrReference, BookingPaymentRequest request, CancellationToken ct)
        => await _payBooking.ConfirmAsync(UserId, qrReference, request.PlayDate!.Value,
            CourtSelectionRequest.ToSelections(request.Items), request.PayInFull!.Value, ct);
}
