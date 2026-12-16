namespace SportHub.Application.Abstractions;

/// <summary>Dịch vụ gửi email (SMTP).</summary>
public interface IEmailSender
{
    Task SendAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default);
}
