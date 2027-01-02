using Microsoft.AspNetCore.Mvc;
using SportHub.Domain.Errors;

namespace SportHub.Api.Errors;

/// <summary>
/// Ánh xạ mã lỗi sang mã HTTP và thông báo nguyên văn (SRS mục 6), rồi dựng ProblemDetails
/// theo RFC 9457 kèm trường mở rộng <c>code</c> (D-06).
/// </summary>
public static class ErrorCatalog
{
    /// <summary>Lỗi không lường trước (HTTP 500), có trong ma trận SRS.</summary>
    public const string Unexpected = "E-SportHub-500";

    /// <summary>Mã nội bộ cho API chưa cài đặt (HTTP 501); chỉ dùng trong giai đoạn dựng khung.</summary>
    public const string NotImplemented = "E-SportHub-501";

    private static readonly Dictionary<string, (int Status, string Title)> Entries = new()
    {
        [ErrorCodes.SlotInPast] = (422, "Khung giờ đã qua thời điểm hiện tại, vui lòng chọn khung giờ khác."),
        [ErrorCodes.SlotJustTaken] = (409, "Khung giờ đã chọn trên sân vừa có người đặt, vui lòng chọn lại."),
        [ErrorCodes.FreeTierGap] = (422, "Tài khoản Gói Thường không được đặt xen kẽ bỏ trống 1 giờ trên cùng sân trong ngày."),
        [ErrorCodes.SlotsNotContiguous] = (422, "Các khung giờ của một hạng mục sân phải liền kề liên tiếp nhau."),
        [ErrorCodes.ConcurrentBookingConflict] = (409, "Khung giờ vừa được người khác hoàn tất đặt trước, giao dịch chưa thu cọc, vui lòng chọn lại."),
        // E-006 chỉ hiển thị ở giao diện, API không trả; giữ để web tra thông báo
        [ErrorCodes.QrNotConfirmed] = (400, "Giao dịch quét mã QR chưa được xác nhận hoàn tất, chưa phát sinh khóa sân hay thu tiền."),
        [ErrorCodes.CheckInCodeNotFound] = (404, "Mã nhận sân không tồn tại hoặc không còn hạng mục sân chờ nhận."),
        [ErrorCodes.CheckInTooEarly] = (422, "Chưa tới thời gian nhận sân hợp lệ, chỉ nhận sân trước giờ bắt đầu tối đa 15 phút."),
        [ErrorCodes.Forbidden] = (403, "Tài khoản không đủ quyền thực hiện."),
        [ErrorCodes.RemainingNotPaid] = (422, "Đơn chưa xác nhận thu đủ phần tiền còn lại tại quầy nên chưa thể hoàn tất."),
        [ErrorCodes.CheckInExpired] = (422, "Hạng mục sân đã tự động hủy do quá hạn nhận sân 15 phút."),
        [ErrorCodes.InvalidCredentials] = (401, "Email, số điện thoại hoặc mật khẩu không đúng."),
        [ErrorCodes.CancelTooLate] = (422, "Đã quá thời hạn cho phép hủy hạng mục sân này."),
        [ErrorCodes.InvalidPrice] = (422, "Đơn giá phải là số nguyên dương và là bội số của 1.000 VNĐ."),
        [ErrorCodes.AccountAlreadyExists] = (409, "Số điện thoại hoặc email đã được đăng ký."),
        [ErrorCodes.AccountLockedOut] = (423, "Tài khoản tạm khóa do đăng nhập sai nhiều lần, vui lòng thử lại sau 5 phút."),
        [ErrorCodes.SessionExpired] = (401, "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."),
        [ErrorCodes.InvalidInput] = (400, "Dữ liệu nhập chưa hợp lệ, vui lòng kiểm tra các trường được đánh dấu."),
        [ErrorCodes.UnderMaintenance] = (503, "Hệ thống đang bảo trì, vui lòng quay lại sau."),
        [ErrorCodes.QrOutdated] = (409, "Mã QR đã hết hiệu lực do hệ thống vừa cập nhật, vui lòng tạo lại mã QR."),
        [ErrorCodes.MaintenanceRequired] = (422, "Chỉ cập nhật được khi đang bảo trì, và chỉ bật bảo trì ngoài giờ hoạt động."),
        [ErrorCodes.BookingDateOutOfRange] = (422, "Chỉ được đặt sân trong vòng 7 ngày tính cả hôm nay."),
        [Unexpected] = (500, "Hệ thống đang gặp sự cố, vui lòng thử lại sau."),
        [NotImplemented] = (501, "Chức năng đang được xây dựng."),
    };

    public static IEnumerable<string> KnownCodes => Entries.Keys;

    /// <summary>Tra mã HTTP và thông báo; mã lạ coi như lỗi không lường trước.</summary>
    public static (string Code, int Status, string Title) Resolve(string code)
        => Entries.TryGetValue(code, out var e) ? (code, e.Status, e.Title) : Resolve(Unexpected);

    /// <summary>Dựng ProblemDetails cho một mã lỗi. <paramref name="problem"/> cho phép truyền <see cref="ValidationProblemDetails"/>.</summary>
    public static ProblemDetails ToProblem(string code, HttpContext http, ProblemDetails? problem = null)
    {
        var (resolved, status, title) = Resolve(code);
        problem ??= new ProblemDetails();
        problem.Type = $"urn:sporthub:error:{resolved}";
        problem.Title = title;
        problem.Status = status;
        problem.Instance = http.Request.Path;
        problem.Extensions["code"] = resolved;
        return problem;
    }

    /// <summary>Ghi ProblemDetails ra response với <c>Content-Type: application/problem+json</c>.</summary>
    public static Task WriteAsync(HttpContext http, string code, CancellationToken ct = default)
    {
        var problem = ToProblem(code, http);
        http.Response.StatusCode = problem.Status!.Value;
        return http.Response.WriteAsJsonAsync(problem, (System.Text.Json.JsonSerializerOptions?)null, "application/problem+json", ct);
    }
}
