using SportHub.Domain.Errors;

namespace SportHub.Application.Exceptions;

/// <summary>
/// Trùng số điện thoại hoặc email khi đăng ký (BR-013). Infrastructure ném khi CSDL báo vi phạm
/// <c>ux_account_email</c> hoặc <c>ux_account_phone</c>; API trả <c>E-SportHub-015</c>.
/// </summary>
public class AccountAlreadyExistsException : DomainException
{
    public AccountAlreadyExistsException() : base(ErrorCodes.AccountAlreadyExists) { }
}

