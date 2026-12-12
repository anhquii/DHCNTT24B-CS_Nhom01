using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class MembershipOrderConfiguration : IEntityTypeConfiguration<MembershipOrder>
{
    public void Configure(EntityTypeBuilder<MembershipOrder> b)
    {
        b.ToTable("membership_order");
        b.HasKey(x => x.Id).HasName("pk_membership_order");
        b.Property(x => x.PaymentMethod).HasMaxLength(20).IsRequired();
        b.HasOne<User>().WithMany().HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_membership_order_user").OnDelete(DeleteBehavior.Restrict);
    }
}