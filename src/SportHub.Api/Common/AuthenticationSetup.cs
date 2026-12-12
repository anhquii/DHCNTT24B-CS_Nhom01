using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using SportHub.Api.Errors;
using SportHub.Domain.Errors;

namespace SportHub.Api.Common;

/// <summary>Xác thực JWT và đổi 401, 403, lỗi kiểm DTO sang ProblemDetails (file 04 mục 7).</summary>
public static class AuthenticationSetup
{
    public static IServiceCollection AddJwtAuthentication(this IServiceCollection services, IConfiguration config)
    {
        // Khóa đọc từ user-secrets hoặc biến môi trường Jwt__SigningKey, không nằm trong repo
        var key = config["Jwt:SigningKey"];
        if (string.IsNullOrEmpty(key) || Encoding.UTF8.GetByteCount(key) < 32)
            throw new InvalidOperationException(
                "Thiếu Jwt:SigningKey (từ 32 byte). Chạy: dotnet user-secrets set \"Jwt:SigningKey\" \"<chuỗi ngẫu nhiên dài>\" --project src/SportHub.Api");

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(o =>
            {
                o.MapInboundClaims = false; // giữ tên claim ngắn: sub, role
                o.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = config["Jwt:Issuer"],
                    ValidateAudience = true,
                    ValidAudience = config["Jwt:Audience"],
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero, // hết 15 phút là hết, không cộng thêm 5 phút mặc định
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                    NameClaimType = "sub",
                    RoleClaimType = "role",
                };
                o.Events = new JwtBearerEvents
                {
                    // Chưa đăng nhập hoặc token hết hạn: 401 E-017 thay vì thân rỗng
                    OnChallenge = async ctx =>
                    {
                        ctx.HandleResponse();
                        await ErrorCatalog.WriteAsync(ctx.HttpContext, ErrorCodes.SessionExpired);
                    },
                    // Đúng người nhưng sai vai trò: 403 E-009
                    OnForbidden = ctx => ErrorCatalog.WriteAsync(ctx.HttpContext, ErrorCodes.Forbidden),
                };
            });
        services.AddAuthorization();
        return services;
    }

    /// <summary>Lỗi kiểm DataAnnotations của DTO trả 400 E-018 kèm <c>errors</c> từng trường.</summary>
    public static IMvcBuilder AddProblemDetailsValidation(this IMvcBuilder mvc)
        => mvc.ConfigureApiBehaviorOptions(o => o.InvalidModelStateResponseFactory = ctx =>
        {
            var problem = ErrorCatalog.ToProblem(ErrorCodes.InvalidInput, ctx.HttpContext,
                new ValidationProblemDetails(ctx.ModelState));
            return new ObjectResult(problem) { StatusCode = problem.Status, ContentTypes = { "application/problem+json" } };
        });
}
