using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;
using SportHub.Infrastructure.Identity;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> b)
    {
        // "user" là từ khóa PostgreSQL nên dùng "users"
        b.ToTable("users", t => t.HasCheckConstraint("ck_users_wallet_balance_non_negative", "wallet_balance >= 0"));
        b.HasKey(x => x.Id).HasName("pk_users");
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.FullName).HasMaxLength(100).IsRequired();
        b.Property(x => x.WalletBalance).HasDefaultValue(0).IsRequired();

        // Hồ sơ nghiệp vụ 1–1 với tài khoản đăng nhập, dùng chung Id (D-04)
        b.HasOne<AppUser>().WithOne().HasForeignKey<User>(x => x.Id)
            .HasConstraintName("fk_users_account").OnDelete(DeleteBehavior.Restrict);
    }
}