using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc12CounterSettlement;

/// <summary>UC-12 Thu phần tiền còn lại tại quầy (FR-013).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/items")]
public class CounterSettlementController : ApiControllerBase
{
    [HttpPost("{itemId:guid}/settle")]
    public IActionResult Settle(Guid itemId) => NotImplementedYet();
}
