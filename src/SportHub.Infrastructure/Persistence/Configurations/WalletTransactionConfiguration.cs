using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Infrastructure.Persistence.Conventions;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class WalletTransactionConfiguration : IEntityTypeConfiguration<WalletTransaction>
{
    public void Configure(EntityTypeBuilder<WalletTransaction> b)
    {
        b.ToTable("wallet_transaction", t =>
        {
            t.HasCheckConstraint("ck_wallet_tx_amount_positive", "amount > 0");
            t.HasCheckConstraint("ck_wallet_tx_balance_after_non_negative", "balance_after >= 0");
        });

        b.HasKey(x => x.Id).HasName("pk_wallet_transaction");
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.Type)
            .HasConversion(new UpperSnakeEnumConverter<WalletTransactionType>())
            .HasMaxLength(30)
            .IsRequired();
        b.Property(x => x.ReferenceId).HasMaxLength(100);
        b.Property(x => x.Note).HasMaxLength(250).IsRequired();

        b.HasIndex(x => new { x.UserId, x.CreatedAt }).HasDatabaseName("ix_wallet_transaction_user_created");

        b.HasOne<User>().WithMany().HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_wallet_transaction_user").OnDelete(DeleteBehavior.Restrict);
    }
}
