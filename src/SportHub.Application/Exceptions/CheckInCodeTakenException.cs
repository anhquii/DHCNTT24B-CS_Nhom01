namespace SportHub.Application.Exceptions;

/// <summary>
/// Mã nhận sân vừa sinh trùng với một đơn chưa kết thúc (<c>ux_order_checkin_code_active</c>).
/// Use case sinh mã khác và làm lại, không báo người dùng (BR-008, file 04 mục 4).
/// </summary>
public class CheckInCodeTakenException : Exception
{
    public CheckInCodeTakenException(Exception? inner = null) : base("Trùng mã nhận sân.", inner) { }
}
