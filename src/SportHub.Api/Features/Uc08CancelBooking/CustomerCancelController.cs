using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Domain.Errors;

namespace SportHub.Api.Features.Uc08CancelBooking;

/// <summary>UC-08 Khách hàng xem trước tiền hoàn, hủy lẻ hạng mục hoặc hủy cả đơn (FR-007, BR-010, BR-012).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/bookings/me")]
public class CustomerCancelController : ApiControllerBase
{
    private readonly CancelBookingUseCase _useCase;

    public CustomerCancelController(CancelBookingUseCase useCase) => _useCase = useCase;

    /// <summary>Tính trước số tiền hoàn dự kiến trước khi khách xác nhận hủy (FR-007).</summary>
    [HttpGet("{orderId:guid}/cancel-preview")]
    [ProducesResponseType<CancelPreviewDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity, "application/problem+json")]
    public async Task<IActionResult> Preview(Guid orderId, [FromQuery] Guid? itemId, CancellationToken ct)
        => Ok(await _useCase.PreviewCancelAsync(GetUserId(), orderId, itemId, ct));

    /// <summary>Hủy lẻ một hạng mục sân trong đơn (giữ nguyên mã nhận sân cho các hạng mục còn lại).</summary>
    [HttpPost("{orderId:guid}/items/{itemId:guid}/cancel")]
    [ProducesResponseType<CancelBookingResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity, "application/problem+json")]
    public async Task<IActionResult> CancelItem(Guid orderId, Guid itemId, CancellationToken ct)
        => Ok(await _useCase.CancelItemAsync(GetUserId(), orderId, itemId, ct));

    /// <summary>Hủy toàn bộ các hạng mục CONFIRMED đủ điều kiện trong đơn.</summary>
    [HttpPost("{orderId:guid}/cancel")]
    [ProducesResponseType<CancelBookingResultDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity, "application/problem+json")]
    public async Task<IActionResult> CancelOrder(Guid orderId, CancellationToken ct)
        => Ok(await _useCase.CancelWholeOrderAsync(GetUserId(), orderId, ct));

    private Guid GetUserId()
    {
        var sub = User.FindFirstValue("sub");
        if (!Guid.TryParse(sub, out var id))
            throw new DomainException(ErrorCodes.SessionExpired);
        return id;
    }
}
