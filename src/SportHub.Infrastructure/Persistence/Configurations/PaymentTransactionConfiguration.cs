using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Infrastructure.Persistence.Conventions;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class PaymentTransactionConfiguration : IEntityTypeConfiguration<PaymentTransaction>
{
    public void Configure(EntityTypeBuilder<PaymentTransaction> b)
    {
        b.ToTable("payment_transaction", t => t.HasCheckConstraint("ck_payment_amount", "amount > 0"));
        b.HasKey(x => x.Id).HasName("pk_payment_transaction");
        b.Property(x => x.TxType).HasConversion(new UpperSnakeEnumConverter<TransactionType>()).HasMaxLength(30);
        b.Property(x => x.QrReference).HasMaxLength(64);
        b.HasOne<BookingOrder>().WithMany().HasForeignKey(x => x.BookingOrderId)
            .HasConstraintName("fk_payment_transaction_order").OnDelete(DeleteBehavior.Restrict);
        b.HasOne<BookingCourtItem>().WithMany().HasForeignKey(x => x.BookingCourtItemId)
            .HasConstraintName("fk_payment_transaction_item").OnDelete(DeleteBehavior.Restrict);
        b.HasOne<MembershipOrder>().WithMany().HasForeignKey(x => x.MembershipOrderId)
            .HasConstraintName("fk_payment_transaction_membership").OnDelete(DeleteBehavior.Restrict);
        // Trigger trg_payment_transaction_append_only viết bằng SQL trong migration
    }
}