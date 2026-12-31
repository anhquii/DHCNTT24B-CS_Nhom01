namespace SportHub.Application.Abstractions;

/// <summary>
/// Cấu hình chế độ QR thanh toán: giữ QR mô phỏng mặc định, kết hợp sinh VietQR Quick Link để thử nghiệm demo.
/// </summary>
public sealed class VietQrOptions
{
    public const string SectionName = "Payment";

    /// <summary>Chế độ hiển thị mặc định: "Simulated" hoặc "VietQr".</summary>
    public string Mode { get; init; } = "Simulated";

    /// <summary>Mã ngân hàng theo chuẩn VietQR (ví dụ: MB, VCB, TCB, ACB, BIDV...).</summary>
    public string BankId { get; init; } = "MB";

    /// <summary>Số tài khoản nhận tiền demo.</summary>
    public string AccountNo { get; init; } = "0900000000";

    /// <summary>Tên chủ tài khoản hiển thị trên ảnh VietQR.</summary>
    public string AccountName { get; init; } = "SPORTHUB DEMO";

    /// <summary>Mẫu ảnh VietQR (compact, compact2, qr_only, print).</summary>
    public string Template { get; init; } = "compact2";

    /// <summary>
    /// Tạo đường dẫn ảnh VietQR Quick Link chứa sẵn số tiền và nội dung chuyển khoản.
    /// Trả về <c>null</c> nếu chưa cấu hình ngân hàng hoặc số tài khoản.
    /// </summary>
    public string? BuildQuickLink(int amount, string addInfo)
    {
        if (string.IsNullOrWhiteSpace(BankId) || string.IsNullOrWhiteSpace(AccountNo) || amount <= 0)
            return null;

        var bank = Uri.EscapeDataString(BankId.Trim());
        var account = Uri.EscapeDataString(AccountNo.Trim());
        var template = string.IsNullOrWhiteSpace(Template) ? "compact2" : Uri.EscapeDataString(Template.Trim());
        var info = Uri.EscapeDataString(addInfo.Trim());
        var name = Uri.EscapeDataString((AccountName ?? string.Empty).Trim());

        var url = $"https://img.vietqr.io/image/{bank}-{account}-{template}.png?amount={amount}&addInfo={info}";
        return string.IsNullOrEmpty(name) ? url : $"{url}&accountName={name}";
    }
}
