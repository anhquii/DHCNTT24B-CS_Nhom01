using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Infrastructure.Identity;

namespace SportHub.Infrastructure.Persistence.Configurations;

/// <summary>Bảng tài khoản của Identity; thêm hai chỉ mục duy nhất là hợp đồng với <c>UnitOfWork</c> (BR-013).</summary>
public class AccountConfiguration : IEntityTypeConfiguration<AppUser>
{
    public const string EmailIndex = "ux_account_email";
    public const string PhoneIndex = "ux_account_phone";

    public void Configure(EntityTypeBuilder<AppUser> b)
    {
        b.ToTable("account");
        b.Property(x => x.PhoneNumber).HasMaxLength(10).IsRequired();
        b.Property(x => x.Email).IsRequired();
        b.Property(x => x.NormalizedEmail).IsRequired();

        // Identity mặc định chỉ có chỉ mục KHÔNG duy nhất trên email; đổi thành duy nhất và đặt tên
        b.HasIndex(x => x.NormalizedEmail).IsUnique().HasDatabaseName(EmailIndex);
        b.HasIndex(x => x.PhoneNumber).IsUnique().HasDatabaseName(PhoneIndex);
        b.HasIndex(x => x.NormalizedUserName).IsUnique().HasDatabaseName("ux_account_user_name");
    }
}

/// <summary>Bảng vai trò; hai vai trò cố định được seed trong migration.</summary>
public class AccountRoleConfiguration : IEntityTypeConfiguration<AppRole>
{
    public static readonly Guid CustomerRoleId = Guid.Parse("8f0c2a51-3c9e-4a7e-9a55-1f6d6b0c0001");
    public static readonly Guid OwnerRoleId = Guid.Parse("8f0c2a51-3c9e-4a7e-9a55-1f6d6b0c0002");

    public void Configure(EntityTypeBuilder<AppRole> b)
    {
        b.ToTable("account_role");
        b.HasIndex(x => x.NormalizedName).IsUnique().HasDatabaseName("ux_account_role_name");
        b.HasData(
            new AppRole { Id = CustomerRoleId, Name = "CUSTOMER", NormalizedName = "CUSTOMER", ConcurrencyStamp = "role-customer" },
            new AppRole { Id = OwnerRoleId, Name = "OWNER", NormalizedName = "OWNER", ConcurrencyStamp = "role-owner" });
    }
}