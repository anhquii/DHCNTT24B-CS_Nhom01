namespace SportHub.Domain.Errors;

/// <summary>Lỗi nghiệp vụ mang mã <c>E-SportHub-xxx</c>; API ánh xạ sang HTTP.</summary>
public class DomainException : Exception
{
    public string Code { get; }

    public DomainException(string code, string? detail = null)
        : base(detail ?? code)
    {
        Code = code;
    }
}