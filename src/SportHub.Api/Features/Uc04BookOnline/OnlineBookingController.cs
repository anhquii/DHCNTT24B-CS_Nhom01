using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc04BookOnline;

namespace SportHub.Api.Features.Uc04BookOnline;

/// <summary>UC-04 Đặt sân trực tuyến: kiểm tra đơn đang chọn trước khi mở QR (FR-004).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/bookings")]
public class OnlineBookingController : ApiControllerBase
{
    private readonly BookOnlineUseCase _bookOnline;

    public OnlineBookingController(BookOnlineUseCase bookOnline) => _bookOnline = bookOnline;

    /// <summary>Kiểm tra các khung giờ đã chọn và tính tiền dự kiến; chưa khóa sân (BR-007).</summary>
    [HttpPost("validate")]
    [ProducesResponseType<BookingQuote>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity, "application/problem+json")]
    public async Task<ActionResult<BookingQuote>> Validate(ValidateBookingRequest request, CancellationToken ct)
        => await _bookOnline.ValidateAsync(
            Guid.Parse(User.FindFirstValue("sub")!),
            request.PlayDate!.Value,
            CourtSelectionRequest.ToSelections(request.Items),
            ct);
}
