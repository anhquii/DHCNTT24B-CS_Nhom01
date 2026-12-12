using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class BookingSlotConfiguration : IEntityTypeConfiguration<BookingSlot>
{
    public void Configure(EntityTypeBuilder<BookingSlot> b)
    {
        b.ToTable("booking_slot", t =>
        {
            t.HasCheckConstraint("ck_slot_price", "applied_unit_price > 0 AND applied_unit_price % 1000 = 0");
            t.HasCheckConstraint("ck_slot_hour", "slot_hour BETWEEN 0 AND 23");
        });
        b.HasKey(x => x.Id).HasName("pk_booking_slot");
        b.HasOne<Court>().WithMany().HasForeignKey(x => x.CourtId)
            .HasConstraintName("fk_booking_slot_court").OnDelete(DeleteBehavior.Restrict);

        // BR-003: chống trùng ô. Tên là hợp đồng với Infrastructure → E-SportHub-005
        b.HasIndex(x => new { x.CourtId, x.PlayDate, x.SlotHour }).IsUnique()
            .HasFilter("is_active_slot").HasDatabaseName("ux_booking_slot_active");
    }
}