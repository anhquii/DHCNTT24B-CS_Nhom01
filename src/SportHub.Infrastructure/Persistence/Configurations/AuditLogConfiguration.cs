using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<AuditLog> b)
    {
        b.ToTable("audit_log");
        b.HasKey(x => x.Id).HasName("pk_audit_log");
        b.Property(x => x.ActionType).HasMaxLength(50).IsRequired();
        b.Property(x => x.EntityName).HasMaxLength(50).IsRequired();
        b.Property(x => x.EntityId).HasMaxLength(64).IsRequired();
        b.Property(x => x.OldValueJson).HasColumnType("jsonb");
        b.Property(x => x.NewValueJson).HasColumnType("jsonb");
        b.HasOne<User>().WithMany().HasForeignKey(x => x.ActorUserId)
            .HasConstraintName("fk_audit_log_actor").OnDelete(DeleteBehavior.Restrict);
        // Trigger trg_audit_log_append_only viết bằng SQL trong migration
    }
}