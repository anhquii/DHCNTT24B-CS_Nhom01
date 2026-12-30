using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc03Schedule;

namespace SportHub.Api.Features.Uc03Schedule;

/// <summary>UC-03 Tra cứu danh sách sân, bảng giá và lưới 14 khung giờ 04 màu (FR-003, BR-001, BR-004, BR-005).</summary>
[AllowAnonymous]
[Route("api")]
public class ScheduleController : ApiControllerBase
{
    private readonly ScheduleUseCase _schedule;

    public ScheduleController(ScheduleUseCase schedule) => _schedule = schedule;

    /// <summary>Lấy danh sách 06 sân cầu lông của cơ sở.</summary>
    [HttpGet("courts")]
    [ProducesResponseType<IReadOnlyList<CourtDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetCourts(CancellationToken ct)
        => Ok(await _schedule.GetCourtsAsync(ct));

    /// <summary>Lấy cấu hình giờ mở cửa, giờ cao điểm và bảng giá Thường / Pro.</summary>
    [HttpGet("pricing")]
    [ProducesResponseType<PricingConfigDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPricing(CancellationToken ct)
        => Ok(await _schedule.GetPricingConfigAsync(ct));

    /// <summary>
    /// Tra cứu lưới 14 khung giờ 04 màu theo ngày (mặc định hôm nay theo giờ Việt Nam UTC+7).
    /// Nếu có Bearer token hợp lệ, đơn giá tự động tính theo gói Pro/Thường của tài khoản tại ngày chơi.
    /// </summary>
    [HttpGet("schedule")]
    [ProducesResponseType<ScheduleResponseDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSchedule([FromQuery] DateOnly? date, [FromQuery] int? courtId, CancellationToken ct)
    {
        Guid? userId = Guid.TryParse(User.FindFirstValue("sub"), out var parsed) ? parsed : null;
        var result = await _schedule.GetScheduleAsync(date, userId, courtId, ct);
        return Ok(result);
    }
}
