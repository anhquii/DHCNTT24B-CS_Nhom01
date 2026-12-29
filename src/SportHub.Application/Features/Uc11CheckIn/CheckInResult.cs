namespace SportHub.Application.Features.Uc11CheckIn;

/// <summary>Các sân nhận được bằng mã và tổng tiền còn thu của những sân đó.</summary>
public sealed record CheckInResult(
    Guid OrderId, string CheckInCode, int RemainingAmount, IReadOnlyList<CheckInItem> Items);

/// <summary><c>ItemStatus</c>: CONFIRMED khi xem trước, CHECKED_IN sau khi xác nhận.</summary>
public sealed record CheckInItem(
    Guid ItemId, int CourtId, DateTimeOffset StartTime, DateTimeOffset EndTime, int RemainingAmount, string ItemStatus);
