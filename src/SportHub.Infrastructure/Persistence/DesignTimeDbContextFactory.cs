using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace SportHub.Infrastructure.Persistence;

/// <summary>
/// Dùng cho <c>dotnet ef migrations add</c>: không cần CSDL thật.
/// <c>database update</c> đọc chuỗi kết nối từ biến môi trường <c>ConnectionStrings__SportHub</c>.
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<SportHubDbContext>
{
    public SportHubDbContext CreateDbContext(string[] args)
    {
        var cs = Environment.GetEnvironmentVariable("ConnectionStrings__SportHub")
                 ?? "Host=localhost;Port=5432;Database=sporthub;Username=postgres";
        var options = new DbContextOptionsBuilder<SportHubDbContext>()
            .UseNpgsql(cs)
            .UseSnakeCaseNamingConvention()
            .Options;
        return new SportHubDbContext(options);
    }
}