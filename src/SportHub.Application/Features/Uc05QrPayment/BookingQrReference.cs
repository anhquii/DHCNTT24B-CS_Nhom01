using System.Globalization;
using System.Security.Cryptography;

namespace SportHub.Application.Features.Uc05QrPayment;

/// <summary>
/// Mã tham chiếu QR thanh toán: <c>SPORTHUB-BOOK-{mili giây Unix}-{8 ký tự hex}</c>. Thời điểm tạo nằm trong mã
/// nên không phải lưu QR chưa trả tiền (BR-007). Khách sửa mã cũng không trả rẻ hơn, vì tiền luôn tính lại lúc xác nhận.
/// </summary>
public static class BookingQrReference
{
    private const string Prefix = "SPORTHUB-BOOK-";
    private const int TimeLength = 13; // đủ tới năm 2286
    private const int RandomLength = 8;

    public static string New(DateTimeOffset now)
        => $"{Prefix}{now.ToUnixTimeMilliseconds()}-{RandomNumberGenerator.GetHexString(RandomLength)}";

    public static bool TryGetIssuedAt(string value, out DateTimeOffset issuedAt)
    {
        issuedAt = default;
        if (value.Length != Prefix.Length + TimeLength + 1 + RandomLength
            || !value.StartsWith(Prefix, StringComparison.Ordinal)
            || value[Prefix.Length + TimeLength] != '-'
            || !value[^RandomLength..].All(char.IsAsciiHexDigitUpper)
            || !long.TryParse(value.AsSpan(Prefix.Length, TimeLength), NumberStyles.None, CultureInfo.InvariantCulture, out var ms))
            return false;

        issuedAt = DateTimeOffset.FromUnixTimeMilliseconds(ms);
        return true;
    }
}
