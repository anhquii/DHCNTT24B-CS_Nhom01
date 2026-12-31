using SportHub.Application.Abstractions;
using SportHub.Application.Events;
using SportHub.Domain.Enums;
using SportHub.Domain.Events;

namespace SportHub.Tests.Unit;

/// <summary>Kiểm Observer gửi email Google SMTP: mặc định tắt, gửi đúng khi bật, và không làm fail giao dịch khi lỗi SMTP.</summary>
public class EmailNotificationHandlerTests
{
    private sealed class FakeLookup(string? email, string? fullName) : IUserEmailLookup
    {
        public int Calls { get; private set; }
        public Task<(string? Email, string? FullName)> FindContactAsync(Guid userId, CancellationToken ct = default)
        {
            Calls++;
            return Task.FromResult((email, fullName));
        }
    }

    private sealed class RecordingEmailSender(bool shouldThrow = false) : IEmailSender
    {
        public List<(string To, string Subject, string Body)> Sent { get; } = [];

        public Task SendAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default)
        {
            if (shouldThrow) throw new InvalidOperationException("SMTP unavailable");
            Sent.Add((toEmail, subject, htmlBody));
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task HandlePaymentRecorded_WhenDisabled_DoesNotLookupOrSend()
    {
        var lookup = new FakeLookup("khach@sporthub.vn", "Nguyễn Văn A");
        var sender = new RecordingEmailSender();
        var handler = new EmailNotificationHandler(new EmailOptions { Enabled = false }, lookup, sender);

        await handler.HandleAsync(new PaymentRecorded(
            Guid.NewGuid(), "membership_order", "ord-1", TransactionType.ProPurchase, 199_000, "SPORTHUB-PRO-1", DateTimeOffset.UtcNow));

        Assert.Equal(0, lookup.Calls);
        Assert.Empty(sender.Sent);
    }

    [Fact]
    public async Task HandlePaymentRecorded_WhenEnabled_SendsEmail()
    {
        var lookup = new FakeLookup("khach@sporthub.vn", "Nguyễn Văn A");
        var sender = new RecordingEmailSender();
        var handler = new EmailNotificationHandler(new EmailOptions { Enabled = true }, lookup, sender);

        await handler.HandleAsync(new PaymentRecorded(
            Guid.NewGuid(), "membership_order", "ord-1", TransactionType.ProPurchase, 199_000, "SPORTHUB-PRO-1", DateTimeOffset.UtcNow));

        var mail = Assert.Single(sender.Sent);
        Assert.Equal("khach@sporthub.vn", mail.To);
        Assert.Contains("Pro", mail.Subject);
        Assert.Contains("SPORTHUB-PRO-1", mail.Body);
    }

    [Fact]
    public async Task HandleItemCancelled_WhenSmtpFails_SwallowsExceptionSoTransactionSucceeds()
    {
        var lookup = new FakeLookup("khach@sporthub.vn", "Nguyễn Văn A");
        var sender = new RecordingEmailSender(shouldThrow: true);
        var handler = new EmailNotificationHandler(new EmailOptions { Enabled = true }, lookup, sender);

        var ex = await Record.ExceptionAsync(() => handler.HandleAsync(new ItemCancelled(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), CancelReason.Customer, 50_000, DateTimeOffset.UtcNow)));

        Assert.Null(ex);
    }
}
