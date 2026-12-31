namespace SportHub.Application.Abstractions;

/// <summary>Cấu hình gửi email thông báo qua Google SMTP (mặc định tắt để không ảnh hưởng test/CI).</summary>
public sealed class EmailOptions
{
    public const string SectionName = "Email";

    public bool Enabled { get; init; } = false;
    public string Host { get; init; } = "smtp.gmail.com";
    public int Port { get; init; } = 587;
    public bool UseSsl { get; init; } = true;
    public string Username { get; init; } = string.Empty;
    public string Password { get; init; } = string.Empty;
    public string FromEmail { get; init; } = string.Empty;
    public string FromName { get; init; } = "SportHub Badminton";
}

/// <summary>Dịch vụ gửi email thông báo (triển khai ở tầng Infrastructure bằng SMTP).</summary>
public interface IEmailSender
{
    Task SendAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default);
}

/// <summary>Tra cứu nhanh email và họ tên khách hàng để gửi thông báo từ sự kiện miền.</summary>
public interface IUserEmailLookup
{
    Task<(string? Email, string? FullName)> FindContactAsync(Guid userId, CancellationToken ct = default);
}
