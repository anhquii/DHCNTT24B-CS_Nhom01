using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Configurations;

public class SystemPricingConfigConfiguration : IEntityTypeConfiguration<SystemPricingConfig>
{
    public void Configure(EntityTypeBuilder<SystemPricingConfig> b)
    {
        // ck_price: 05 giá > 0 và bội 1.000 (BR-004) → E-SportHub-014
        b.ToTable("system_pricing_config", t => t.HasCheckConstraint("ck_price",
            "normal_price_free > 0 AND normal_price_free % 1000 = 0 AND " +
            "peak_price_free > 0 AND peak_price_free % 1000 = 0 AND " +
            "normal_price_pro > 0 AND normal_price_pro % 1000 = 0 AND " +
            "peak_price_pro > 0 AND peak_price_pro % 1000 = 0 AND " +
            "pro_plan_price > 0 AND pro_plan_price % 1000 = 0"));
        b.HasKey(x => x.Id).HasName("pk_system_pricing_config");
        b.Property(x => x.Id).ValueGeneratedNever();

        // Giá mặc định ở file 01 mục 4
        b.HasData(new SystemPricingConfig(
            id: 1, openHour: 8, closeHour: 22, peakStartHour: 17, peakEndHour: 21,
            normalPriceFree: 80_000, peakPriceFree: 120_000,
            normalPricePro: 50_000, peakPricePro: 80_000,
            proPlanPrice: 199_000, proDurationDays: 30,
            updatedAt: new DateTimeOffset(2026, 12, 7, 0, 0, 0, TimeSpan.Zero)));
    }
}