using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc10WalkInBooking;

/// <summary>UC-10 Đặt sân tại quầy (FR-010, D-01); dùng lại use case của UC-04.</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/walk-in-bookings")]
public class WalkInBookingController : ApiControllerBase
{
    [HttpPost]
    public IActionResult Create() => NotImplementedYet();
}
