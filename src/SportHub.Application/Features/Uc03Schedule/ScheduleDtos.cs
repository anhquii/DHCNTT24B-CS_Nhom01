namespace SportHub.Application.Features.Uc03Schedule;

/// <summary>Thông tin một sân cầu lông (FR-003).</summary>
public sealed record CourtDto(
    int Id,
    int CourtNumber,
    string Name,
    string? Description);

/// <summary>Cấu hình giờ hoạt động và bảng giá hiện hành (FR-003, BR-004).</summary>
public sealed record PricingConfigDto(
    int OpenHour,
    int CloseHour,
    int PeakStartHour,
    int PeakEndHour,
    int NormalPriceFree,
    int PeakPriceFree,
    int NormalPricePro,
    int PeakPricePro,
    int ProPlanPrice,
    int ProDurationDays,
    DateTimeOffset UpdatedAt);

/// <summary>Một ô 01 giờ trên lưới 04 màu: PAST (Xám), AVAILABLE (Trắng), BOOKED (Đỏ); Vàng do client tự giữ cục bộ.</summary>
public sealed record ScheduleSlotDto(
    int SlotHour,
    string Label,
    string Status,
    bool IsPeak,
    int UnitPrice,
    int RegularPrice,
    int ProPrice);

/// <summary>Lưới khung giờ của một sân trong ngày.</summary>
public sealed record CourtScheduleDto(
    int CourtId,
    int CourtNumber,
    string CourtName,
    string? Description,
    IReadOnlyList<ScheduleSlotDto> Slots);

/// <summary>Kết quả tra cứu lịch sân theo ngày kèm gói áp dụng và bảng giá.</summary>
public sealed record ScheduleResponseDto(
    DateOnly PlayDate,
    string AppliedTier,
    PricingConfigDto Pricing,
    IReadOnlyList<CourtScheduleDto> Courts);
