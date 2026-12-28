using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc09OwnerSchedule;

namespace SportHub.Api.Features.Uc09OwnerSchedule;

/// <summary>UC-09 Xem lịch điều phối sân (FR-010).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/schedule")]
public class OwnerScheduleController : ApiControllerBase
{
    private readonly OwnerScheduleUseCase _schedule;

    public OwnerScheduleController(OwnerScheduleUseCase schedule) => _schedule = schedule;

    /// <summary>Lưới 06 sân × 14 khung giờ của một ngày; bỏ trống <c>date</c> là hôm nay.</summary>
    [HttpGet]
    [ProducesResponseType<OwnerScheduleGrid>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    public async Task<ActionResult<OwnerScheduleGrid>> Get([FromQuery] DateOnly? date, CancellationToken ct)
        => await _schedule.GetAsync(date, ct);
}
