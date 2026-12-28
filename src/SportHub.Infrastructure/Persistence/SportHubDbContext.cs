using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SportHub.Domain.Entities;
using SportHub.Infrastructure.Identity;

namespace SportHub.Infrastructure.Persistence;

/// <summary>
/// DbContext duy nhất, gồm cả bảng của ASP.NET Core Identity (đổi tên thành <c>account*</c>).
/// Tên bảng, cột snake_case; ràng buộc đặt tên tường minh trong Configurations.
/// </summary>
public class SportHubDbContext : IdentityDbContext<AppUser, AppRole, Guid>
{
    public SportHubDbContext(DbContextOptions<SportHubDbContext> options) : base(options) { }

    /// <summary>Hồ sơ nghiệp vụ (bảng <c>users</c>). Không đặt tên <c>Users</c> vì Identity đã dùng tên đó cho <c>AppUser</c>.</summary>
    public DbSet<User> UserProfiles => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Court> Courts => Set<Court>();
    public DbSet<SystemPricingConfig> SystemPricingConfigs => Set<SystemPricingConfig>();
    public DbSet<BookingOrder> BookingOrders => Set<BookingOrder>();
    public DbSet<BookingCourtItem> BookingCourtItems => Set<BookingCourtItem>();
    public DbSet<BookingSlot> BookingSlots => Set<BookingSlot>();
    public DbSet<PaymentTransaction> PaymentTransactions => Set<PaymentTransaction>();
    public DbSet<MembershipOrder> MembershipOrders => Set<MembershipOrder>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<WalletTransaction> WalletTransactions => Set<WalletTransaction>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Identity tạo mô hình bảng của nó trước, sau đó mới đổi tên và thêm cấu hình riêng
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<IdentityUserRole<Guid>>().ToTable("account_user_role");
        modelBuilder.Entity<IdentityUserClaim<Guid>>().ToTable("account_claim");
        modelBuilder.Entity<IdentityRoleClaim<Guid>>().ToTable("account_role_claim");
        modelBuilder.Entity<IdentityUserLogin<Guid>>().ToTable("account_login");
        modelBuilder.Entity<IdentityUserToken<Guid>>().ToTable("account_token");

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(SportHubDbContext).Assembly);
    }
}