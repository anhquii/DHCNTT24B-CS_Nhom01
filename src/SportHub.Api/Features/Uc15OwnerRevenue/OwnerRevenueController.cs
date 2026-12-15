using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc15OwnerRevenue;

namespace SportHub.Api.Features.Uc15OwnerRevenue;

/// <summary>UC-15 Thống kê doanh thu 03 nguồn, hiệu suất sân và chuỗi theo ngày cho Chủ sân (FR-014, BRQ-010).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner/revenue")]
public class OwnerRevenueController : ApiControllerBase
{
    private readonly OwnerRevenueUseCase _useCase;

    public OwnerRevenueController(OwnerRevenueUseCase useCase) => _useCase = useCase;

    /// <summary>
    /// Tổng hợp báo cáo doanh thu trong khoảng <paramref name="from"/>..<paramref name="to"/> (mặc định 7 ngày gần nhất theo giờ Việt Nam UTC+7).
    /// </summary>
    [HttpGet]
    [ProducesResponseType<OwnerRevenueReportDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetReport(
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to, CancellationToken ct)
        => Ok(await _useCase.GetReportAsync(from, to, ct));
}
