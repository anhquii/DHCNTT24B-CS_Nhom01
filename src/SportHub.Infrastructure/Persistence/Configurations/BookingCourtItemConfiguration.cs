using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Infrastructure.Persistence.Conventions;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class BookingCourtItemConfiguration : IEntityTypeConfiguration<BookingCourtItem>
{
    public void Configure(EntityTypeBuilder<BookingCourtItem> b)
    {
        var statuses = UpperSnakeEnumConverter<ItemStatus>.SqlInList();
        b.ToTable("booking_court_item", t =>
        {
            t.HasCheckConstraint("ck_item_money",
                "item_paid_amount >= 0 AND refunded_amount >= 0 AND refunded_amount <= item_paid_amount");
            t.HasCheckConstraint("ck_item_state",
                $"item_status IN ({statuses}) " +
                "AND (item_status NOT IN ('CHECKED_IN', 'COMPLETED') OR checked_in_at IS NOT NULL) " +
                "AND (item_status NOT IN ('CANCELLED_BY_USER', 'CANCELLED_BY_OWNER', 'NO_SHOW_CANCELLED') OR cancelled_at IS NOT NULL)");
        });
        b.HasKey(x => x.Id).HasName("pk_booking_court_item");
        b.Property(x => x.ItemStatus).HasConversion(new UpperSnakeEnumConverter<ItemStatus>()).HasMaxLength(30);

        // Giá trị dẫn xuất (BR-012) không lưu
        b.Ignore(x => x.Subtotal);
        b.Ignore(x => x.Remaining);
        b.Ignore(x => x.IsActive);

        b.HasOne<Court>().WithMany().HasForeignKey(x => x.CourtId)
            .HasConstraintName("fk_booking_court_item_court").OnDelete(DeleteBehavior.Restrict);
        b.HasMany(x => x.Slots).WithOne().HasForeignKey(s => s.BookingCourtItemId)
            .HasConstraintName("fk_booking_slot_item").OnDelete(DeleteBehavior.Restrict);
        b.Navigation(x => x.Slots).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}