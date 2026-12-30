using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc12CounterSettlement;

namespace SportHub.Api.Features.Uc12CounterSettlement;

/// <summary>UC-12 Thu phần tiền còn lại tại quầy (FR-013).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/items")]
public class CounterSettlementController : ApiControllerBase
{
    private readonly CounterSettlementUseCase _settlement;

    public CounterSettlementController(CounterSettlementUseCase settlement) => _settlement = settlement;

    /// <summary>Thu đủ phần còn lại của một sân đã nhận; thu sau giờ chơi thì đóng ca luôn.</summary>
    [HttpPost("{itemId:guid}/settle")]
    [ProducesResponseType<SettlementReceipt>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    public async Task<ActionResult<SettlementReceipt>> Settle(Guid itemId, CancellationToken ct)
        => await _settlement.SettleAsync(itemId, ct, CurrentUserId);
}
