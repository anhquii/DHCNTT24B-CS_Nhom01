using System.Text;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace SportHub.Infrastructure.Persistence.Conventions;

/// <summary>Lưu enum thành chuỗi UPPER_SNAKE (CancelledByUser → CANCELLED_BY_USER) khớp tài liệu.</summary>
public class UpperSnakeEnumConverter<TEnum> : ValueConverter<TEnum, string> where TEnum : struct, Enum
{
    public UpperSnakeEnumConverter()
        : base(v => ToUpperSnake(v.ToString()), v => Enum.Parse<TEnum>(FromUpperSnake(v)))
    {
    }

    public static string ToUpperSnake(string name)
    {
        var sb = new StringBuilder();
        for (var i = 0; i < name.Length; i++)
        {
            if (i > 0 && char.IsUpper(name[i])) sb.Append('_');
            sb.Append(char.ToUpperInvariant(name[i]));
        }
        return sb.ToString();
    }

    private static string FromUpperSnake(string value)
        => string.Concat(value.Split('_').Select(p => p[0] + p[1..].ToLowerInvariant()));

    /// <summary>Danh sách giá trị đã đổi, dùng trong ràng buộc CHECK.</summary>
    public static string SqlInList()
        => string.Join(", ", Enum.GetNames<TEnum>().Select(n => $"'{ToUpperSnake(n)}'"));
}