using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SportHub.Infrastructure.Identity;
using SportHub.Infrastructure.Persistence;

namespace SportHub.Tests.Integration;

/// <summary>Tài khoản Chủ sân tạo lúc chạy lần đầu từ cấu hình (D-04), không seed trong migration.</summary>
[Collection(PostgresCollection.Name)]
public class OwnerSeedTests
{
    private readonly PostgresFixture _fx;

    public OwnerSeedTests(PostgresFixture fx) => _fx = fx;

    [Fact]
    public async Task Startup_OwnerConfigured_CreatesAccountProfileAndRoleOnce()
    {
        // Giá trị chỉ dùng cho test
        await using var factory = new ApiFactory(_fx.ConnectionString).WithWebHostBuilder(b => b
            .UseSetting("Owner:Phone", "+84900000001")
            .UseSetting("Owner:Email", "Owner.Test@SportHub.vn")
            .UseSetting("Owner:Password", "TestOnly123")
            .UseSetting("Owner:FullName", "Chủ sân Test"));
        _ = factory.CreateClient(); // khởi động app, chạy DatabaseInitializer

        using var scope = factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        var db = scope.ServiceProvider.GetRequiredService<SportHubDbContext>();

        var owners = await users.GetUsersInRoleAsync("OWNER");
        var owner = Assert.Single(owners);
        Assert.Equal("0900000001", owner.PhoneNumber);
        Assert.Equal("owner.test@sporthub.vn", owner.Email);
        Assert.True(await users.CheckPasswordAsync(owner, "TestOnly123"));
        Assert.NotEqual("TestOnly123", owner.PasswordHash); // chỉ lưu bản băm

        var profile = await db.UserProfiles.SingleAsync(u => u.Id == owner.Id);
        Assert.Equal("Chủ sân Test", profile.FullName);
    }
}
