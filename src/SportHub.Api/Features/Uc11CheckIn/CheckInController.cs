using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc11CheckIn;

namespace SportHub.Api.Features.Uc11CheckIn;

/// <summary>UC-11 Check-in nhận sân bằng Mã 6 số hoặc QR (FR-011).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/check-in")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity, "application/problem+json")]
public class CheckInController : ApiControllerBase
{
    private readonly CheckInUseCase _checkIn;

    public CheckInController(CheckInUseCase checkIn) => _checkIn = checkIn;

    /// <summary>Danh sách sân hợp lệ và tiền còn thu; <c>code</c> là Mã 6 số hoặc nội dung QR.</summary>
    [HttpGet("{code}")]
    [ProducesResponseType<CheckInResult>(StatusCodes.Status200OK)]
    public async Task<ActionResult<CheckInResult>> Preview(string code, CancellationToken ct)
        => await _checkIn.PreviewAsync(code, ct);

    /// <summary>Chuyển đồng loạt các sân hợp lệ sang CHECKED_IN.</summary>
    [HttpPost("{code}")]
    [ProducesResponseType<CheckInResult>(StatusCodes.Status200OK)]
    public async Task<ActionResult<CheckInResult>> Confirm(string code, CancellationToken ct)
        => await _checkIn.ConfirmAsync(code, ct, CurrentUserId);
}
