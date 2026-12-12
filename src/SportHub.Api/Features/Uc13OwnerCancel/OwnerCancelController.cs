using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc13OwnerCancel;

/// <summary>UC-13 Chủ sân hủy lịch đặt (FR-007, D-02); dùng chính sách hoàn tiền của UC-08.</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/items")]
public class OwnerCancelController : ApiControllerBase
{
    [HttpPost("{itemId:guid}/cancel")]
    public IActionResult Cancel(Guid itemId) => NotImplementedYet();
}
