using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Uc06ProMembership;
using SportHub.Domain.Errors;

namespace SportHub.Api.Features.Uc06ProMembership;

/// <summary>UC-06 Mua và gia hạn Gói thành viên Pro qua QR mô phỏng (FR-002, FR-008, BR-005).</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/membership/pro")]
public class MembershipController : ApiControllerBase
{
    private readonly ProMembershipUseCase _useCase;

    public MembershipController(ProMembershipUseCase useCase) => _useCase = useCase;

    /// <summary>Xem trạng thái Gói Pro hiện tại, ngày hết hạn và bảng giá gói.</summary>
    [HttpGet]
    [ProducesResponseType<ProStatusDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetStatus(CancellationToken ct)
        => Ok(await _useCase.GetStatusAsync(GetUserId(), ct));

    /// <summary>Sinh mã QR mô phỏng thanh toán Gói Pro; chưa nâng hạng cho tới khi xác nhận.</summary>
    [HttpPost("qr")]
    [ProducesResponseType<ProQrDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> CreateQr(CancellationToken ct)
        => Ok(await _useCase.CreateQrAsync(GetUserId(), ct));

    /// <summary>Xác nhận hoàn tất thanh toán QR mô phỏng: cộng hạn Gói Pro, lưu chứng từ và AuditLog.</summary>
    [HttpPost("confirm")]
    [ProducesResponseType<ProPurchaseReceiptDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> ConfirmPayment([FromBody] ConfirmProPaymentRequest request, CancellationToken ct)
        => Ok(await _useCase.ConfirmPaymentAsync(GetUserId(), request.QrReference, ct));

    /// <summary>Thanh toán mua/gia hạn Gói Pro trực tiếp bằng số dư Thẻ SportHub.</summary>
    [HttpPost("pay-wallet")]
    [ProducesResponseType<ProPurchaseReceiptDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> PayWithWallet(CancellationToken ct)
        => Ok(await _useCase.PayWithWalletAsync(GetUserId(), ct));

    private Guid GetUserId()
    {
        var sub = User.FindFirstValue("sub");
        if (!Guid.TryParse(sub, out var id))
            throw new DomainException(ErrorCodes.SessionExpired);
        return id;
    }
}

public sealed record ConfirmProPaymentRequest(
    [Required(ErrorMessage = "Vui lòng cung cấp mã tham chiếu QR.")]
    [MaxLength(100, ErrorMessage = "Mã tham chiếu QR tối đa 100 ký tự.")]
    string QrReference);
