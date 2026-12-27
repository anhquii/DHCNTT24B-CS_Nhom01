using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc04BookOnline;

/// <summary>UC-04 Đặt sân trực tuyến: kiểm tra đơn đang chọn trước khi mở QR (FR-004).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/bookings")]
public class OnlineBookingController : ApiControllerBase
{
    /// <summary>Kiểm tra các khung giờ đã chọn và tính tiền dự kiến; chưa khóa sân (BR-007).</summary>
    [HttpPost("validate")]
    public IActionResult Validate() => NotImplementedYet();
}
