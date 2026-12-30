using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Common;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Domain.Errors;

namespace SportHub.Api.Features.Uc07MyBookings;

/// <summary>UC-07 Xem danh sách (phân trang) và chi tiết đơn đặt sân của khách hàng (FR-006, BR-012).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/bookings/me")]
public class MyBookingsController : ApiControllerBase
{
    private readonly MyBookingsUseCase _useCase;

    public MyBookingsController(MyBookingsUseCase useCase) => _useCase = useCase;

    /// <summary>Lấy danh sách đơn đặt sân của khách hàng đang đăng nhập (phân trang).</summary>
    [HttpGet]
    [ProducesResponseType<PagedResult<MyBookingSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = PagedResult<MyBookingSummaryDto>.DefaultPageSize,
        CancellationToken ct = default)
        => Ok(await _useCase.ListMyBookingsAsync(GetUserId(), page, pageSize, ct));

    /// <summary>Xem chi tiết một đơn đặt sân (mã Check-in 6 số, QR, hạng mục sân, chứng từ thanh toán).</summary>
    [HttpGet("{orderId:guid}")]
    [ProducesResponseType<MyBookingDetailDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<IActionResult> GetDetail(Guid orderId, CancellationToken ct)
        => Ok(await _useCase.GetMyBookingDetailAsync(GetUserId(), orderId, ct));

    private Guid GetUserId()
    {
        var sub = User.FindFirstValue("sub");
        if (!Guid.TryParse(sub, out var id))
            throw new DomainException(ErrorCodes.SessionExpired);
        return id;
    }
}
