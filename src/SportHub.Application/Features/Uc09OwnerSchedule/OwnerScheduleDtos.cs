namespace SportHub.Application.Features.Uc09OwnerSchedule;

/// <summary>Lưới điều phối của một ngày.</summary>
public sealed record OwnerScheduleGrid(DateOnly PlayDate, IReadOnlyList<OwnerCourt> Courts);

public sealed record OwnerCourt(int CourtId, int CourtNumber, string Name, IReadOnlyList<OwnerSlot> Slots);

/// <summary>
/// Một ô 01 giờ. <c>Status</c>: PAST (quá giờ), ONGOING (đang diễn ra, còn trống, đặt quầy được theo D-01),
/// AVAILABLE (trống), BOOKED (đã đặt, có <c>Booking</c>).
/// </summary>
public sealed record OwnerSlot(int SlotHour, string Status, OwnerBooking? Booking);

/// <summary>
/// Hạng mục đang giữ ô, đủ để Chủ sân Check-in, thu tiền hoặc hủy.
/// <c>PaidAmount</c> là số khách đã trả cho sân này, dùng hiện số tiền hoàn dự kiến khi Chủ sân hủy (FR-007).
/// </summary>
public sealed record OwnerBooking(
    Guid OrderId, Guid ItemId, string? CustomerName, string CheckInCode, string ItemStatus,
    DateTimeOffset StartTime, DateTimeOffset EndTime, int RemainingAmount, int PaidAmount);
