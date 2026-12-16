using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using SportHub.Application.Abstractions;

namespace SportHub.Infrastructure.Services;

/// <summary>Gửi email qua SMTP (Gmail App Password đọc từ user-secrets hoặc biến môi trường <c>Smtp:*</c>).</summary>
public sealed class SmtpEmailSender : IEmailSender
{
    private readonly IConfiguration _config;

    public SmtpEmailSender(IConfiguration config) => _config = config;

    public async Task SendAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default)
    {
        var host = _config["Smtp:Host"] ?? "smtp.gmail.com";
        var port = _config.GetValue("Smtp:Port", 587);
        var user = _config["Smtp:User"];
        var pass = _config["Smtp:Password"];
        var fromName = _config["Smtp:FromName"] ?? "SportHub";

        if (string.IsNullOrWhiteSpace(user) || string.IsNullOrWhiteSpace(pass))
            throw new InvalidOperationException(
                "Thiếu cấu hình Smtp:User / Smtp:Password trong user-secrets hoặc biến môi trường.");

        using var message = new MailMessage
        {
            From = new MailAddress(user, fromName),
            Subject = subject,
            Body = htmlBody,
            IsBodyHtml = true,
        };
        message.To.Add(new MailAddress(toEmail));

        using var client = new SmtpClient(host, port)
        {
            EnableSsl = true,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false,
            Credentials = new NetworkCredential(user, pass),
        };

        await client.SendMailAsync(message, ct);
    }
}
