using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;

namespace SportHub.Api.Features.Uc11CheckIn;

/// <summary>UC-11 Check-in nhận sân bằng Mã 6 số hoặc QR (FR-011).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/check-in")]
public class CheckInController : ApiControllerBase
{
    /// <summary>Danh sách hạng mục hợp lệ và tiền còn thu của mã.</summary>
    [HttpGet("{code}")]
    public IActionResult Preview(string code) => NotImplementedYet();

    /// <summary>Chuyển đồng loạt các hạng mục hợp lệ sang CHECKED_IN.</summary>
    [HttpPost("{code}")]
    public IActionResult Confirm(string code) => NotImplementedYet();
}
