using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc04BookOnline;

/// <summary>UC-04 Đặt sân trực tuyến: kiểm tra giỏ đặt trước khi mở QR (FR-004).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/bookings/cart")]
public class BookingCartController : ApiControllerBase
{
    /// <summary>Kiểm tra giỏ và tính tiền dự kiến; chưa khóa sân (BR-007).</summary>
    [HttpPost("validate")]
    public IActionResult Validate() => NotImplementedYet();
}
