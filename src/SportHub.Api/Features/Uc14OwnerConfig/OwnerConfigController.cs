using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc14OwnerConfig;
using SportHub.Domain.Errors;

namespace SportHub.Api.Features.Uc14OwnerConfig;

/// <summary>UC-14 Quản lý thông tin 06 sân và cấu hình khung giờ / bảng giá hệ thống (FR-009, BR-004).</summary>
[Authorize(Roles = Roles.Owner)]
[Route("api/owner")]
public class OwnerConfigController : ApiControllerBase
{
    private readonly OwnerConfigUseCase _useCase;

    public OwnerConfigController(OwnerConfigUseCase useCase) => _useCase = useCase;

    /// <summary>Lấy danh sách 06 sân để Chủ sân quản trị.</summary>
    [HttpGet("courts")]
    [ProducesResponseType<IReadOnlyList<OwnerCourtDto>>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetCourts(CancellationToken ct)
        => Ok(await _useCase.GetCourtsAsync(ct));

    /// <summary>Cập nhật tên và mô tả một sân.</summary>
    [HttpPut("courts/{id:int}")]
    [ProducesResponseType<OwnerCourtDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<IActionResult> UpdateCourt(int id, [FromBody] UpdateCourtInput request, CancellationToken ct)
    {
        var updated = await _useCase.UpdateCourtAsync(GetUserId(), id, request, ct);
        if (updated is null) return NotFound();
        return Ok(updated);
    }

    /// <summary>Lấy cấu hình khung giờ hoạt động, giờ cao điểm và bảng giá Thường / Pro.</summary>
    [HttpGet("pricing-config")]
    [ProducesResponseType<SystemPricingConfigDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetPricingConfig(CancellationToken ct)
        => Ok(await _useCase.GetPricingConfigAsync(ct));

    /// <summary>Cập nhật cấu hình khung giờ và bảng giá; phát sự kiện AuditLog PRICING_CONFIG_CHANGED.</summary>
    [HttpPut("pricing-config")]
    [ProducesResponseType<SystemPricingConfigDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdatePricingConfig([FromBody] UpdatePricingConfigInput request, CancellationToken ct)
        => Ok(await _useCase.UpdatePricingConfigAsync(GetUserId(), request, ct));

    /// <summary>Bật chế độ bảo trì ngoài giờ hoạt động trước khi sửa sân hoặc bảng giá (BR-016).</summary>
    [HttpPost("maintenance/start")]
    [ProducesResponseType<SystemPricingConfigDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> StartMaintenance(CancellationToken ct)
        => Ok(await _useCase.StartMaintenanceAsync(ct));

    /// <summary>Tắt chế độ bảo trì sau khi hoàn tất cập nhật cấu hình (BR-016).</summary>
    [HttpPost("maintenance/end")]
    [ProducesResponseType<SystemPricingConfigDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> EndMaintenance(CancellationToken ct)
        => Ok(await _useCase.EndMaintenanceAsync(ct));

    private Guid GetUserId()
    {
        var sub = User.FindFirstValue("sub");
        if (!Guid.TryParse(sub, out var id))
            throw new DomainException(ErrorCodes.SessionExpired);
        return id;
    }
}
