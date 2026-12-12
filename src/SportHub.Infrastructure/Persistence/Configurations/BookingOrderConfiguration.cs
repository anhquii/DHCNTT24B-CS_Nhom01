using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Infrastructure.Persistence.Conventions;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class BookingOrderConfiguration : IEntityTypeConfiguration<BookingOrder>
{
    public void Configure(EntityTypeBuilder<BookingOrder> b)
    {
        b.ToTable("booking_order");
        b.HasKey(x => x.Id).HasName("pk_booking_order");
        b.Property(x => x.WalkInName).HasMaxLength(100);
        b.Property(x => x.WalkInPhone).HasMaxLength(15);
        b.Property(x => x.BookingChannel).HasConversion(new UpperSnakeEnumConverter<BookingChannel>()).HasMaxLength(20);
        b.Property(x => x.AppliedTier).HasConversion(new UpperSnakeEnumConverter<MembershipTier>()).HasMaxLength(10);
        b.Property(x => x.CheckInCode).HasMaxLength(6).IsFixedLength().IsRequired();

        // Giá trị dẫn xuất (BR-012) không lưu
        b.Ignore(x => x.ActiveRemainingAmount);
        b.Ignore(x => x.IsFullyPaid);

        b.HasOne<User>().WithMany().HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_booking_order_user").OnDelete(DeleteBehavior.Restrict);
        b.HasMany(x => x.Items).WithOne().HasForeignKey(i => i.BookingOrderId)
            .HasConstraintName("fk_booking_court_item_order").OnDelete(DeleteBehavior.Restrict);
        b.Navigation(x => x.Items).UsePropertyAccessMode(PropertyAccessMode.Field);

        // BR-008: mã nhận sân không trùng giữa các đơn chưa kết thúc
        b.HasIndex(x => x.CheckInCode).IsUnique()
            .HasFilter("is_code_active").HasDatabaseName("ux_order_checkin_code_active");
    }
}