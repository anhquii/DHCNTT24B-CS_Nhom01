using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc13OwnerCancel;

namespace SportHub.Api.Features.Uc13OwnerCancel;

/// <summary>UC-13 Chủ sân hủy lịch đặt (FR-007, D-02); dùng chính sách hoàn tiền của UC-08.</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/items")]
public class OwnerCancelController : ApiControllerBase
{
    private readonly OwnerCancelUseCase _cancel;

    public OwnerCancelController(OwnerCancelUseCase cancel) => _cancel = cancel;

    /// <summary>Chủ sân hủy một hạng mục trước giờ bắt đầu (Now &lt; StartTime); hoàn 100% số đã trả và giải phóng ô.</summary>
    [HttpPost("{itemId:guid}/cancel")]
    [ProducesResponseType<OwnerCancelReceipt>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    public async Task<ActionResult<OwnerCancelReceipt>> Cancel(Guid itemId, CancellationToken ct)
        => await _cancel.CancelAsync(itemId, CurrentUserId, ct);
}
