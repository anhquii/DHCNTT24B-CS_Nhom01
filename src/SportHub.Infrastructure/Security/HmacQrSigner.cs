using System.Buffers.Text;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using SportHub.Application.Abstractions;

namespace SportHub.Infrastructure.Security;

/// <summary>Ký QR nhận sân: <c>orderId.expiresAtUnix.chữ_ký</c>, HMAC-SHA256, Base64Url (file 04 mục 7).</summary>
public class HmacQrSigner : IQrSigner
{
    private readonly byte[] _key;

    public HmacQrSigner(string? signingKey)
    {
        _key = Encoding.UTF8.GetBytes(signingKey ?? string.Empty);
        if (_key.Length < 32)
            throw new InvalidOperationException(
                "Thiếu Qr:SigningKey (từ 32 byte, khác khóa JWT). Chạy: dotnet user-secrets set \"Qr:SigningKey\" \"<chuỗi ngẫu nhiên dài>\" --project src/SportHub.Api");
    }

    public string Sign(Guid bookingOrderId, DateTimeOffset expiresAt)
    {
        var data = $"{bookingOrderId:N}.{expiresAt.ToUnixTimeSeconds()}";
        return $"{data}.{Signature(data)}";
    }

    public bool TryVerify(string payload, DateTimeOffset now, out Guid bookingOrderId)
    {
        bookingOrderId = Guid.Empty;
        var parts = payload.Split('.');
        // Kiểm chữ ký trước, chỉ đọc nội dung khi chữ ký đúng
        return parts.Length == 3
            && CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(Signature($"{parts[0]}.{parts[1]}")), Encoding.UTF8.GetBytes(parts[2]))
            && long.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out var expiresAt)
            && now.ToUnixTimeSeconds() <= expiresAt
            && Guid.TryParseExact(parts[0], "N", out bookingOrderId);
    }

    private string Signature(string data)
        => Base64Url.EncodeToString(HMACSHA256.HashData(_key, Encoding.UTF8.GetBytes(data)));
}
