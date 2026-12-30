using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Api.Features.Uc04BookOnline;
using SportHub.Application.Features.Uc10WalkInBooking;

namespace SportHub.Api.Features.Uc10WalkInBooking;

/// <summary>UC-10 Đặt sân tại quầy (FR-010, D-01); dùng lại use case của UC-04.</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/walk-in-bookings")]
public class WalkInBookingController : ApiControllerBase
{
    private readonly WalkInBookingUseCase _walkIn;

    public WalkInBookingController(WalkInBookingUseCase walkIn) => _walkIn = walkIn;

    /// <summary>Tạo đơn khách vãng lai, thu 20% hoặc 100%; ô đang diễn ra vẫn đặt được.</summary>
    [HttpPost]
    [ProducesResponseType<WalkInReceipt>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity, "application/problem+json")]
    public async Task<ActionResult<WalkInReceipt>> Create(WalkInBookingRequest request, CancellationToken ct)
        => await _walkIn.CreateAsync(request.WalkInName, request.WalkInPhone, request.PlayDate!.Value,
            CourtSelectionRequest.ToSelections(request.Items), request.PayInFull!.Value, ct, CurrentUserId);
}
