using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc09OwnerSchedule;

/// <summary>UC-09 Xem lịch điều phối sân (FR-010).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/schedule")]
public class OwnerScheduleController : ApiControllerBase
{
    /// <summary>Lưới 06 sân × 14 khung giờ của một ngày.</summary>
    [HttpGet]
    public IActionResult Get([FromQuery] DateOnly date) => NotImplementedYet();
}
