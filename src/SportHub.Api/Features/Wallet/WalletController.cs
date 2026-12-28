using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Common;
using SportHub.Application.Features.Wallet;
using SportHub.Domain.Errors;

namespace SportHub.Api.Features.Wallet;

/// <summary>Thẻ số dư SportHub: xem số dư tiền hoàn và lịch sử biến động.</summary>
[Authorize(Roles = Roles.Customer)]
[Route("api/wallet")]
public class WalletController : ApiControllerBase
{
    private readonly WalletUseCase _useCase;

    public WalletController(WalletUseCase useCase) => _useCase = useCase;

    /// <summary>Xem số dư hiện tại và lịch sử cộng/trừ tiền trên Thẻ SportHub.</summary>
    [HttpGet("me")]
    [ProducesResponseType<WalletSummaryDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMyWallet(CancellationToken ct)
        => Ok(await _useCase.GetMyWalletAsync(GetUserId(), ct));

    private Guid GetUserId()
    {
        var sub = User.FindFirstValue("sub");
        if (!Guid.TryParse(sub, out var id))
            throw new DomainException(ErrorCodes.SessionExpired);
        return id;
    }
}
