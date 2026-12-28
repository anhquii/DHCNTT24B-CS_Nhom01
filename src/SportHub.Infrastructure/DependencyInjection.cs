using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SportHub.Application.Abstractions;
using SportHub.Application.Events;
using SportHub.Application.Features.Uc03Schedule;
using SportHub.Application.Features.Uc06ProMembership;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Application.Features.Uc14OwnerConfig;
using SportHub.Application.Features.Uc15OwnerRevenue;
using SportHub.Application.Features.Wallet;
using SportHub.Domain.Events;
using SportHub.Infrastructure.Events;
using SportHub.Infrastructure.Identity;
using SportHub.Infrastructure.Persistence;
using SportHub.Infrastructure.Persistence.Repositories;
using SportHub.Infrastructure.Services;

namespace SportHub.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        var connectionString = config.GetConnectionString("SportHub")
            ?? throw new InvalidOperationException(
                "Thiếu ConnectionStrings:SportHub. Đặt bằng user-secrets hoặc biến môi trường ConnectionStrings__SportHub.");

        services.AddDbContext<SportHubDbContext>(o => o
            .UseNpgsql(connectionString)
            .UseSnakeCaseNamingConvention());

        // ASP.NET Core Identity chỉ đăng ký ở đây (D-04). Hasher mặc định là PBKDF2.
        services.AddIdentityCore<AppUser>(o =>
            {
                // BR-013: từ 8 ký tự, có chữ số; "có chữ cái" và tối đa 64 kiểm ở DTO
                o.Password.RequiredLength = 8;
                o.Password.RequireDigit = true;
                o.Password.RequireLowercase = false;
                o.Password.RequireUppercase = false;
                o.Password.RequireNonAlphanumeric = false;
                o.User.RequireUniqueEmail = true;
                // BR-013: sai 05 lần liên tiếp thì khóa 05 phút
                o.Lockout.MaxFailedAccessAttempts = 5;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
                o.Lockout.AllowedForNewUsers = true;
            })
            .AddRoles<AppRole>()
            .AddEntityFrameworkStores<SportHubDbContext>();

        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<DatabaseInitializer>();
        services.AddSingleton<IClock, SystemClock>();
        services.AddScoped<IAccountService, AccountService>();
        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddSingleton<IEmailSender, SmtpEmailSender>();
        services.AddSingleton<IPasswordResetOtpStore, InMemoryPasswordResetOtpStore>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<IUserProfileRepository, UserProfileRepository>();
        services.AddScoped<IScheduleReadRepository, ScheduleReadRepository>();
        // Observer: IEventPublisher + AuditLogHandler (phần B)
        services.AddScoped<IEventPublisher, EventPublisher>();
        services.AddScoped<IAuditLogWriter, EfAuditLogWriter>();
        services.AddScoped<AuditLogHandler>();
        services.AddScoped<IEventHandler<PaymentRecorded>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IEventHandler<ItemCancelled>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IEventHandler<RefundIssued>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IEventHandler<PricingConfigChanged>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IProMembershipRepository, ProMembershipRepository>();
        services.AddScoped<IMyBookingsReadRepository, MyBookingsReadRepository>();
        services.AddScoped<ICancelBookingRepository, CancelBookingRepository>();
        services.AddScoped<IOwnerConfigRepository, OwnerConfigRepository>();
        services.AddScoped<IOwnerRevenueReadRepository, OwnerRevenueReadRepository>();
        services.AddScoped<IWalletRepository, WalletRepository>();
        // TODO(UC-04/11, A): đăng ký IQrSigner
        return services;
    }
}