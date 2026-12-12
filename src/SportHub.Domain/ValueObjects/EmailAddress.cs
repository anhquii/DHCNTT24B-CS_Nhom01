using SportHub.Domain.Errors;

namespace SportHub.Domain.ValueObjects;

/// <summary>Email đã chuẩn hóa về chữ thường, tối đa 254 ký tự (BR-013). Value Object.</summary>
public sealed record EmailAddress
{
    public const int MaxLength = 254;

    public string Value { get; }

    private EmailAddress(string value) => Value = value;

    public static EmailAddress Create(string? input)
        => TryCreate(input, out var email)
            ? email
            : throw new DomainException(ErrorCodes.InvalidInput, "Email không đúng định dạng.");

    public static bool TryCreate(string? input, out EmailAddress email)
    {
        email = null!;
        if (string.IsNullOrWhiteSpace(input)) return false;

        var value = input.Trim().ToLowerInvariant();
        var at = value.IndexOf('@');
        // Đúng một '@', hai phía không rỗng, tên miền có dấu chấm, không có khoảng trắng
        var valid = value.Length <= MaxLength
                    && at > 0
                    && at == value.LastIndexOf('@')
                    && value.IndexOf('.', at) > at + 1
                    && !value.EndsWith('.')
                    && !value.Any(char.IsWhiteSpace);
        if (!valid) return false;

        email = new EmailAddress(value);
        return true;
    }

    public override string ToString() => Value;
}