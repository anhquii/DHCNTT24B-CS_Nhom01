using Microsoft.EntityFrameworkCore;
using Npgsql;
using SportHub.Infrastructure.Persistence;
using SportHub.Infrastructure.Persistence.Configurations;

namespace SportHub.Tests.Integration;

[Collection(PostgresCollection.Name)]
public class DatabaseSchemaTests
{
    private readonly PostgresFixture _fx;

    public DatabaseSchemaTests(PostgresFixture fx) => _fx = fx;

    private async Task<string?> IndexDefAsync(string name)
    {
        await using var db = _fx.CreateContext();
        return await db.Database
            .SqlQuery<string>($"SELECT indexdef AS \"Value\" FROM pg_indexes WHERE indexname = {name}")
            .SingleOrDefaultAsync();
    }

    [Fact]
    public async Task Migrate_FreshDatabase_CreatesSlotActiveUniqueIndex()
    {
        // Bắt lỗi đổi tên ràng buộc làm vỡ hợp đồng với UnitOfWork (file 04 mục 6, ý 5)
        var indexDef = await IndexDefAsync(UnitOfWork.SlotActiveIndex);

        Assert.NotNull(indexDef);
        Assert.Contains("UNIQUE", indexDef);
        Assert.Contains("is_active_slot", indexDef);
    }

    [Theory]
    [InlineData(AccountConfiguration.EmailIndex, "normalized_email")]
    [InlineData(AccountConfiguration.PhoneIndex, "phone_number")]
    [InlineData("ux_refresh_token_hash", "token_hash")]
    public async Task Migrate_FreshDatabase_CreatesAccountUniqueIndexes(string indexName, string column)
    {
        var indexDef = await IndexDefAsync(indexName);

        Assert.NotNull(indexDef);
        Assert.Contains("UNIQUE", indexDef);
        Assert.Contains(column, indexDef);
    }

    [Fact]
    public async Task Migrate_FreshDatabase_SeedsRolesCourtsAndDefaultPricing()
    {
        await using var db = _fx.CreateContext();

        var roles = await db.Roles.Select(r => r.Name).OrderBy(n => n).ToListAsync();
        var courts = await db.Courts.OrderBy(c => c.CourtNumber).ToListAsync();
        var pricing = await db.SystemPricingConfigs.SingleAsync();

        Assert.Equal(["CUSTOMER", "OWNER"], roles);
        Assert.Equal(Enumerable.Range(1, 6), courts.Select(c => c.CourtNumber));
        Assert.Equal(80_000, pricing.NormalPriceFree);
        Assert.Equal(120_000, pricing.PeakPriceFree);
        Assert.Equal(50_000, pricing.NormalPricePro);
        Assert.Equal(80_000, pricing.PeakPricePro);
        Assert.Equal(199_000, pricing.ProPlanPrice);
    }

    [Fact]
    public async Task InsertUserProfile_WithoutAccount_IsRejectedByForeignKey()
    {
        // Hồ sơ users phải có tài khoản cùng Id (D-04)
        await using var db = _fx.CreateContext();

        var ex = await Assert.ThrowsAsync<PostgresException>(() => db.Database.ExecuteSqlRawAsync(
            "INSERT INTO users (id, full_name, created_at) VALUES (gen_random_uuid(), 'Khách', now())"));

        Assert.Equal("fk_users_account", ex.ConstraintName);
    }

    [Theory]
    [InlineData("UPDATE payment_transaction SET amount = 2000")]
    [InlineData("DELETE FROM payment_transaction")]
    public async Task PaymentTransaction_UpdateOrDelete_IsBlockedByTrigger(string sql)
    {
        await using var db = _fx.CreateContext();
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync(
            "INSERT INTO payment_transaction (id, tx_type, amount, created_at) VALUES (gen_random_uuid(), 'FULL_PAY', 1000, now())");

        var ex = await Assert.ThrowsAsync<PostgresException>(() => db.Database.ExecuteSqlRawAsync(sql));

        Assert.Contains("chỉ cho phép thêm", ex.MessageText);
        await tx.RollbackAsync();
    }
}
