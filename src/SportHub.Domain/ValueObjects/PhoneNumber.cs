using SportHub.Domain.Errors;

namespace SportHub.Domain.ValueObjects;

/// <summary>
/// Số điện thoại Việt Nam đã chuẩn hóa (BR-013): 10 chữ số bắt đầu bằng 0.
/// Value Object: bất biến, hai số cùng giá trị là bằng nhau.
/// </summary>
public sealed record PhoneNumber
{
    public string Value { get; }

    private PhoneNumber(string value) => Value = value;

    /// <summary>Chuẩn hóa rồi kiểm; sai định dạng thì ném <see cref="DomainException"/> mã E-018.</summary>
    public static PhoneNumber Create(string? input)
        => TryCreate(input, out var phone)
            ? phone
            : throw new DomainException(ErrorCodes.InvalidInput, "Số điện thoại phải gồm 10 hoặc 11 chữ số, bắt đầu bằng 0.");

    public static bool TryCreate(string? input, out PhoneNumber phone)
    {
        phone = null!;
        if (string.IsNullOrWhiteSpace(input)) return false;

        // Bỏ khoảng trắng, dấu chấm, gạch ngang mà người dùng hay gõ
        var digits = new string(input.Where(c => !char.IsWhiteSpace(c) && c is not '.' and not '-').ToArray());
        if (digits.StartsWith("+84")) digits = "0" + digits[3..];

        if (digits.Length is < 10 or > 11 || digits[0] != '0' || !digits.All(char.IsAsciiDigit)) return false;
        phone = new PhoneNumber(digits);
        return true;
    }

    public override string ToString() => Value;
}