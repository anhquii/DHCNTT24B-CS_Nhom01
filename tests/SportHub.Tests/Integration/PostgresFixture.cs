using Microsoft.EntityFrameworkCore;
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
    }

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();
}

[CollectionDefinition(Name)]
public class PostgresCollection : ICollectionFixture<PostgresFixture>
{
    public const string Name = "Postgres";
}
