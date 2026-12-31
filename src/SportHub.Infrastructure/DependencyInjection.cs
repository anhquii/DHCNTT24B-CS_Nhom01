using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SportHub.Application.Abstractions;
using SportHub.Application.Events;
using SportHub.Application.Features.Uc03Schedule;
using SportHub.Application.Features.Uc04BookOnline;
using SportHub.Application.Features.Uc05QrPayment;
using SportHub.Application.Features.Uc06ProMembership;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Application.Features.Uc09OwnerSchedule;
using SportHub.Application.Features.Uc10WalkInBooking;
using SportHub.Application.Features.Uc11CheckIn;
using SportHub.Application.Features.Uc12CounterSettlement;
using SportHub.Application.Features.Uc14OwnerConfig;
using SportHub.Application.Features.Uc15OwnerRevenue;
using SportHub.Domain.Events;
using SportHub.Infrastructure.Events;
using SportHub.Application.Features.Uc13OwnerCancel;
using SportHub.Application.Features.Uc16AutoCancelNoShow;
using SportHub.Application.Features.Uc17AutoComplete;
using SportHub.Infrastructure.Identity;
using SportHub.Infrastructure.Persistence;
using SportHub.Infrastructure.Persistence.Repositories;
using SportHub.Infrastructure.Security;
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
        // Observer: IEventPublisher + AuditLogHandler + EmailNotificationHandler (phần B)
        services.AddScoped<IEventPublisher, EventPublisher>();
        services.AddScoped<IAuditLogWriter, EfAuditLogWriter>();
        services.AddScoped<AuditLogHandler>();
        services.AddScoped<IEventHandler<PaymentRecorded>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IEventHandler<ItemCancelled>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IEventHandler<RefundIssued>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IEventHandler<PricingConfigChanged>>(sp => sp.GetRequiredService<AuditLogHandler>());
        services.AddScoped<IEventHandler<ItemCheckedIn>>(sp => sp.GetRequiredService<AuditLogHandler>());

        // Cấu hình VietQR demo + Email Google SMTP (mặc định tắt)
        var vietQrOptions = config.GetSection(VietQrOptions.SectionName).Get<VietQrOptions>() ?? new VietQrOptions();
        services.AddSingleton(vietQrOptions);

        var emailOptions = config.GetSection(EmailOptions.SectionName).Get<EmailOptions>() ?? new EmailOptions();
        services.AddSingleton(emailOptions);
        services.AddScoped<IUserEmailLookup, EfUserEmailLookup>();
        services.AddScoped<IEmailSender, SmtpEmailSender>();
        services.AddScoped<EmailNotificationHandler>();
        services.AddScoped<IEventHandler<PaymentRecorded>>(sp => sp.GetRequiredService<EmailNotificationHandler>());
        services.AddScoped<IEventHandler<ItemCancelled>>(sp => sp.GetRequiredService<EmailNotificationHandler>());
        services.AddScoped<IScheduleReadRepository, ScheduleReadRepository>();
        services.AddScoped<IProMembershipRepository, ProMembershipRepository>();
        services.AddScoped<IMyBookingsReadRepository, MyBookingsReadRepository>();
        services.AddScoped<ICancelBookingRepository, CancelBookingRepository>();
        services.AddScoped<IOwnerConfigRepository, OwnerConfigRepository>();
        services.AddScoped<IOwnerRevenueReadRepository, OwnerRevenueReadRepository>();

        services.AddScoped<IAccountService, AccountService>();
        services.AddSingleton<ITokenService, JwtTokenService>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<IUserProfileRepository, UserProfileRepository>();

        services.AddSingleton<IQrSigner>(new HmacQrSigner(config["Qr:SigningKey"]));
        services.AddScoped<IAccountLock, AccountLock>();
        // Decorator: bỏ lớp Logging ở đây thì log mất, use case không phải sửa (file 04 mục 3)
        services.AddScoped<BookingRepository>();
        services.AddScoped<IBookingRepository>(sp => new LoggingBookingRepository(
            sp.GetRequiredService<BookingRepository>(), sp.GetRequiredService<ILogger<LoggingBookingRepository>>()));
        services.AddScoped<BookOnlineUseCase>();
        services.AddScoped<PayBookingUseCase>();
        services.AddScoped<IOwnerScheduleRepository, OwnerScheduleRepository>();
        services.AddScoped<OwnerScheduleUseCase>();
        services.AddScoped<WalkInBookingUseCase>();
        services.AddScoped<ICheckInRepository, CheckInRepository>();
        services.AddScoped<CheckInUseCase>();
        services.AddScoped<ICounterSettlementRepository, CounterSettlementRepository>();
        services.AddScoped<CounterSettlementUseCase>();
        services.AddScoped<IOwnerCancelRepository, OwnerCancelRepository>();
        services.AddScoped<OwnerCancelUseCase>();
        services.AddScoped<IAutoCancelNoShowRepository, AutoCancelNoShowRepository>();
        services.AddScoped<AutoCancelNoShowUseCase>();
        services.AddScoped<IAutoCompleteRepository, AutoCompleteRepository>();
        services.AddScoped<AutoCompleteUseCase>();
        return services;
    }
}