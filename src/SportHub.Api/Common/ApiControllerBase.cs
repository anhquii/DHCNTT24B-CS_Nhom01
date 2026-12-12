using Microsoft.AspNetCore.Mvc;
using SportHub.Api.Errors;

namespace SportHub.Api.Common;

/// <summary>Lớp cha của mọi controller: khai báo khuôn lỗi ProblemDetails cho Swagger.</summary>
[ApiController]
[Produces("application/json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, "application/problem+json")]
[ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError, "application/problem+json")]
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>Trả 501 cho endpoint đang ở dạng khung.</summary>
    protected ObjectResult NotImplementedYet()
    {
        var problem = ErrorCatalog.ToProblem(ErrorCatalog.NotImplemented, HttpContext);
        return new ObjectResult(problem) { StatusCode = problem.Status, ContentTypes = { "application/problem+json" } };
    }
}
