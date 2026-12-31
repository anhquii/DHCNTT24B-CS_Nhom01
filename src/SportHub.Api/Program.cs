using Microsoft.OpenApi;
using SportHub.Api.Common;
using SportHub.Api.Errors;
using SportHub.Api.Services;
using SportHub.Application.Features.Uc01Auth;
using SportHub.Application.Features.Uc03Schedule;
using SportHub.Application.Features.Uc06ProMembership;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Application.Features.Uc14OwnerConfig;
using SportHub.Application.Features.Uc15OwnerRevenue;
using SportHub.Infrastructure;
using SportHub.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers().AddProblemDetailsValidation();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    var xml = Path.Combine(AppContext.BaseDirectory, "SportHub.Api.xml");
    if (File.Exists(xml)) o.IncludeXmlComments(xml);

    // Nút Authorize trên Swagger UI: dán access token, không cần gõ chữ Bearer
    o.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "Dán access token",
    });
    o.AddSecurityRequirement(doc => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", doc)] = [],
    });
});
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddScoped<AuthUseCase>();
builder.Services.AddScoped(sp =>
{
    var maxAdvanceDays = builder.Configuration.GetValue("Booking:MaxAdvanceDays", ScheduleUseCase.DefaultMaxAdvanceDays);
    return new ScheduleUseCase(
        sp.GetRequiredService<IScheduleReadRepository>(),
        sp.GetRequiredService<SportHub.Application.Abstractions.IClock>(),
        maxAdvanceDays);
});
builder.Services.AddScoped<ProMembershipUseCase>();
builder.Services.AddScoped<MyBookingsUseCase>();
builder.Services.AddScoped<CancelBookingUseCase>();
builder.Services.AddScoped<OwnerConfigUseCase>();
builder.Services.AddScoped<OwnerRevenueUseCase>();
builder.Services.AddHostedService<BookingMaintenanceHostedService>();
builder.Services.AddJwtAuthentication(builder.Configuration);

// CORS: chỉ origin của web; AllowCredentials để cookie refresh token đi kèm (file 04 mục 7)
var webOrigin = builder.Configuration["Cors:WebOrigin"] ?? "http://localhost:5173";
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(webOrigin).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<DatabaseInitializer>().InitializeAsync();
}

app.UseExceptionHandler();
app.UseSwagger();
app.UseSwaggerUI();
app.UseCors();
app.UseAuthentication(); // phải đứng trước UseAuthorization
app.UseAuthorization();
app.MapControllers();

app.Run();

/// <summary>Mở cho WebApplicationFactory trong test.</summary>
public partial class Program;
