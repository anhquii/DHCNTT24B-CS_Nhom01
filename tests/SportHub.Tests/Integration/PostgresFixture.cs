using Microsoft.EntityFrameworkCore;
using SportHub.Domain.Entities;
using SportHub.Infrastructure.Identity;
using SportHub.Infrastructure.Persistence;
using Testcontainers.PostgreSql;

namespace SportHub.Tests.Integration;

/// <summary>
/// Một container PostgreSQL thật cho cả lớp test, chạy migration để có đúng chỉ mục,
/// ràng buộc, trigger (file 04 mục 6). Cần Docker Desktop đang chạy.
/// </summary>
public class PostgresFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:17-alpine").Build();

    /// <summary>Id tài khoản Chủ sân dùng chung trong test tích hợp để thỏa khóa ngoại <c>fk_audit_log_actor</c>.</summary>
    public Guid TestOwnerId { get; } = Guid.NewGuid();

    public string ConnectionString => _container.GetConnectionString();

    public SportHubDbContext CreateContext()
        => new(new DbContextOptionsBuilder<SportHubDbContext>()
            .UseNpgsql(ConnectionString)
            .UseSnakeCaseNamingConvention()
            .Options);

    public async Task InitializeAsync()
    {
        await _container.StartAsync();
        await using var db = CreateContext();
        await db.Database.MigrateAsync();
        db.Users.Add(new AppUser
        {
            Id = TestOwnerId,
            UserName = "test-owner@sporthub.local",
            NormalizedUserName = "TEST-OWNER@SPORTHUB.LOCAL",
            Email = "test-owner@sporthub.local",
            NormalizedEmail = "TEST-OWNER@SPORTHUB.LOCAL",
            PhoneNumber = "0900000999",
            SecurityStamp = Guid.NewGuid().ToString(),
        });
        db.UserProfiles.Add(new User(TestOwnerId, "Chủ sân test", DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();
    }

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();
}

[CollectionDefinition(Name)]
public class PostgresCollection : ICollectionFixture<PostgresFixture>
{
    public const string Name = "Postgres";
}
