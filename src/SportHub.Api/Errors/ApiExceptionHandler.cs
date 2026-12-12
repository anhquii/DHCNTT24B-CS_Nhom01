using Microsoft.AspNetCore.Diagnostics;
using SportHub.Domain.Errors;

namespace SportHub.Api.Errors;

/// <summary>
/// Đổi mọi ngoại lệ sang ProblemDetails. Lỗi nghiệp vụ trả mã SRS;
/// lỗi khác trả <c>E-SportHub-500</c> với thông điệp chung, chi tiết chỉ ghi log (file 04 mục 7).
/// </summary>
public class ApiExceptionHandler : IExceptionHandler
{
    private readonly ILogger<ApiExceptionHandler> _logger;

    public ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) => _logger = logger;

    public async ValueTask<bool> TryHandleAsync(HttpContext http, Exception exception, CancellationToken ct)
    {
        string code;
        if (exception is DomainException domain)
        {
            code = domain.Code;
        }
        else
        {
            _logger.LogError(exception, "Lỗi không lường trước tại {Path}", http.Request.Path);
            code = ErrorCatalog.Unexpected;
        }

        await ErrorCatalog.WriteAsync(http, code, ct);
        return true;
    }
}
