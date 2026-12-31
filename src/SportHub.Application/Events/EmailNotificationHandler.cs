using System.Net;
using SportHub.Application.Abstractions;
using SportHub.Domain.Enums;
using SportHub.Domain.Events;

namespace SportHub.Application.Events;

/// <summary>
/// Observer gửi email thông báo qua Google SMTP khi phát sinh thanh toán hoặc hủy sân.
/// Mặc định tắt (<c>Email:Enabled = false</c>) và luôn bắt lỗi để không ảnh hưởng giao dịch CSDL.
/// </summary>
public sealed class EmailNotificationHandler :
    IEventHandler<PaymentRecorded>,
    IEventHandler<ItemCancelled>
{
    private readonly EmailOptions _options;
    private readonly IUserEmailLookup _userLookup;
    private readonly IEmailSender _emailSender;

    public EmailNotificationHandler(
        EmailOptions options,
        IUserEmailLookup userLookup,
        IEmailSender emailSender)
    {
        _options = options;
        _userLookup = userLookup;
        _emailSender = emailSender;
    }

    public async Task HandleAsync(PaymentRecorded e, CancellationToken ct = default)
    {
        if (!_options.Enabled || e.ActorUserId is null) return;

        try
        {
            var (email, fullName) = await _userLookup.FindContactAsync(e.ActorUserId.Value, ct);
            if (string.IsNullOrWhiteSpace(email)) return;

            var name = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(fullName) ? "Quý khách" : fullName);
            var amountText = $"{e.Amount:N0}đ";
            var refText = WebUtility.HtmlEncode(e.QrReference ?? e.EntityId);

            var (subject, detail) = e.TxType switch
            {
                TransactionType.ProPurchase => (
                    "[SportHub] Xác nhận kích hoạt / gia hạn Thẻ hội viên Pro",
                    $"Giao dịch mua/gia hạn <strong>Thẻ hội viên Pro</strong> đã được xác nhận với số tiền <strong>{amountText}</strong>."),
                TransactionType.DepositPay => (
                    "[SportHub] Xác nhận thanh toán cọc đặt sân",
                    $"Giao dịch thanh toán tiền cọc đặt sân đã được xác nhận với số tiền <strong>{amountText}</strong>."),
                TransactionType.FullPay => (
                    "[SportHub] Xác nhận thanh toán đặt sân thành công",
                    $"Giao dịch thanh toán toàn bộ đơn đặt sân đã được xác nhận với số tiền <strong>{amountText}</strong>."),
                _ => (
                    "[SportHub] Thông báo xác nhận giao dịch",
                    $"Giao dịch của bạn đã được ghi nhận với số tiền <strong>{amountText}</strong>.")
            };

            var body = $"""
                <p>Xin chào {name},</p>
                <p>{detail}</p>
                <p>Mã tham chiếu: <code>{refText}</code></p>
                <p>Cảm ơn bạn đã sử dụng dịch vụ của <strong>SportHub</strong>.</p>
                """;

            await _emailSender.SendAsync(email, subject, body, ct);
        }
        catch
        {
            // Lỗi SMTP đã được SmtpEmailSender ghi log; không để ảnh hưởng giao dịch chính.
        }
    }

    public async Task HandleAsync(ItemCancelled e, CancellationToken ct = default)
    {
        if (!_options.Enabled || e.ActorUserId is null) return;

        try
        {
            var (email, fullName) = await _userLookup.FindContactAsync(e.ActorUserId.Value, ct);
            if (string.IsNullOrWhiteSpace(email)) return;

            var name = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(fullName) ? "Quý khách" : fullName);
            var refundLine = e.RefundedAmount > 0
                ? $"Số tiền hoàn lại: <strong>{e.RefundedAmount:N0}đ</strong>."
                : "Không phát sinh khoản hoàn tiền theo chính sách hủy.";

            var body = $"""
                <p>Xin chào {name},</p>
                <p>Hạng mục đặt sân trong đơn <code>{e.OrderId}</code> đã được hủy thành công.</p>
                <p>{refundLine}</p>
                <p>Trân trọng,<br/><strong>SportHub</strong></p>
                """;

            await _emailSender.SendAsync(email, "[SportHub] Thông báo hủy lịch đặt sân", body, ct);
        }
        catch
        {
            // Lỗi SMTP đã được SmtpEmailSender ghi log; không để ảnh hưởng giao dịch chính.
        }
    }
}
