namespace SportHub.Domain.Errors;

/// <summary>
/// Mã lỗi theo ma trận SRS mục 6. Thông điệp hiển thị nằm ở tầng API.
/// Đổi luật thì sửa SRS trước rồi mới sửa ở đây.
/// </summary>
public static class ErrorCodes
{
    public const string SlotInPast = "E-SportHub-001";
    public const string SlotJustTaken = "E-SportHub-002";
    public const string FreeTierGap = "E-SportHub-003";
    public const string SlotsNotContiguous = "E-SportHub-004";
    public const string ConcurrentBookingConflict = "E-SportHub-005";
    public const string QrNotConfirmed = "E-SportHub-006";
    public const string CheckInCodeNotFound = "E-SportHub-007";
    public const string CheckInTooEarly = "E-SportHub-008";
    public const string Forbidden = "E-SportHub-009";
    public const string RemainingNotPaid = "E-SportHub-010";
    public const string CheckInExpired = "E-SportHub-011";
    public const string InvalidCredentials = "E-SportHub-012";
    public const string CancelTooLate = "E-SportHub-013";
    public const string InvalidPrice = "E-SportHub-014";
    public const string AccountAlreadyExists = "E-SportHub-015";
    public const string AccountLockedOut = "E-SportHub-016";
    public const string SessionExpired = "E-SportHub-017";
    public const string InvalidInput = "E-SportHub-018";
    public const string UnderMaintenance = "E-SportHub-019";
    public const string QrOutdated = "E-SportHub-020";
    public const string MaintenanceRequired = "E-SportHub-021";
    public const string BookingDateOutOfRange = "E-SportHub-022";
}