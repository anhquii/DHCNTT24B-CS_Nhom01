using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class CourtConfiguration : IEntityTypeConfiguration<Court>
{
    public void Configure(EntityTypeBuilder<Court> b)
    {
        b.ToTable("court", t => t.HasCheckConstraint("ck_court_number", "court_number BETWEEN 1 AND 6"));
        b.HasKey(x => x.Id).HasName("pk_court");
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.Name).HasMaxLength(50).IsRequired();
        b.Property(x => x.Description).HasMaxLength(500);
        b.HasIndex(x => x.CourtNumber).IsUnique().HasDatabaseName("ux_court_number");

        // Dữ liệu khởi tạo: 06 sân (file 04 mục 4)
        b.HasData(Enumerable.Range(1, 6).Select(n => new Court(n, n, $"Sân {n}")));
    }
}