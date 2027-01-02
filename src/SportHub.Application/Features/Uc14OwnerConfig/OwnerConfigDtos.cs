namespace SportHub.Application.Features.Uc14OwnerConfig;

public sealed record OwnerCourtDto(
    int Id,
    int CourtNumber,
    string Name,
    string? Description,
    bool IsActive);

public sealed record UpdateCourtInput(
    string Name,
    string? Description,
    bool IsActive = true);

public sealed record SystemPricingConfigDto(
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
    DateTimeOffset UpdatedAt,
    bool IsUnderMaintenance = false);

public sealed record UpdatePricingConfigInput(
    int OpenHour,
    int CloseHour,
    int PeakStartHour,
    int PeakEndHour,
    int NormalPriceFree,
    int PeakPriceFree,
    int NormalPricePro,
    int PeakPricePro,
    int ProPlanPrice,
    int ProDurationDays);
