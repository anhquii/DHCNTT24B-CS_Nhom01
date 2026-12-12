using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.ValueObjects;
using SportHub.Infrastructure.Identity;

namespace SportHub.Infrastructure.Persistence;

/// <summary>
/// Chạy lúc khởi động: áp migration khi <c>APPLY_MIGRATIONS=true</c> và tạo tài khoản Chủ sân
/// từ cấu hình <c>Owner:*</c> (user-secrets hoặc biến môi trường). Không seed mật khẩu trong repo.
/// </summary>
public class DatabaseInitializer
{
    private const string OwnerRole = "OWNER";

    private readonly SportHubDbContext _db;
    private readonly UserManager<AppUser> _users;
    private readonly IConfiguration _config;
    private readonly IClock _clock;
    private readonly ILogger<DatabaseInitializer> _logger;

    public DatabaseInitializer(SportHubDbContext db, UserManager<AppUser> users, IConfiguration config,
        IClock clock, ILogger<DatabaseInitializer> logger)
    {
        _db = db;
        _users = users;
        _config = config;
        _clock = clock;
        _logger = logger;
    }

    public async Task InitializeAsync(CancellationToken ct = default)
    {
        if (_config.GetValue<bool>("APPLY_MIGRATIONS"))
        {
            await _db.Database.MigrateAsync(ct);
            _logger.LogInformation("Đã áp migration.");
        }

        await EnsureOwnerAsync(ct);
    }

    private async Task EnsureOwnerAsync(CancellationToken ct)
    {
        var password = _config["Owner:Password"];
        if (string.IsNullOrWhiteSpace(_config["Owner:Phone"]) || string.IsNullOrWhiteSpace(password)) return;
        if ((await _users.GetUsersInRoleAsync(OwnerRole)).Count > 0) return;

        var phone = PhoneNumber.Create(_config["Owner:Phone"]);
        var email = EmailAddress.Create(_config["Owner:Email"]);
        var account = new AppUser
        {
            Id = Guid.NewGuid(),
            UserName = phone.Value,
            PhoneNumber = phone.Value,
            Email = email.Value,
        };

        // Tài khoản (Identity) và hồ sơ (Domain) ghi chung một giao dịch
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var created = await _users.CreateAsync(account, password);
        if (!created.Succeeded)
            throw new InvalidOperationException(
                "Không tạo được tài khoản Chủ sân: " + string.Join("; ", created.Errors.Select(e => e.Description)));
        await _users.AddToRoleAsync(account, OwnerRole);

        _db.UserProfiles.Add(new User(account.Id, _config["Owner:FullName"] ?? "Chủ sân", _clock.Now));
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        _logger.LogInformation("Đã tạo tài khoản Chủ sân.");
    }
}