using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Application.Features.Uc03Schedule;

/// <summary>
/// Use case UC-03: Tra cứu danh sách 06 sân, bảng giá và lưới 14 khung giờ 04 màu (FR-003, BR-001, BR-004, BR-005).
/// </summary>
public class ScheduleUseCase
{
    public const string SlotPast = "PAST";
    public const string SlotAvailable = "AVAILABLE";
    public const string SlotBooked = "BOOKED";

    /// <summary>Số ngày tối đa cho phép xem/đặt sân trước tính từ hôm nay (khớp BOOKING_WINDOW_DAYS ở FE).</summary>
    public const int DefaultMaxAdvanceDays = 7;

    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    private static readonly TimeZoneInfo VietnamZone =
        TimeZoneInfo.CreateCustomTimeZone("SE Asia Standard Time", VietnamOffset, "UTC+7", "UTC+7");

    private readonly IScheduleReadRepository _readRepo;
    private readonly IClock _clock;
    private readonly int _maxAdvanceDays;

    public ScheduleUseCase(
        IScheduleReadRepository readRepo,
        IClock clock,
        int maxAdvanceDays = DefaultMaxAdvanceDays)
    {
        _readRepo = readRepo;
        _clock = clock;
        _maxAdvanceDays = maxAdvanceDays > 0 ? maxAdvanceDays : DefaultMaxAdvanceDays;
    }

    public async Task<IReadOnlyList<CourtDto>> GetCourtsAsync(CancellationToken ct = default)
    {
        var courts = await _readRepo.ListCourtsAsync(ct);
        return courts
            .OrderBy(c => c.CourtNumber)
            .Select(c => new CourtDto(c.Id, c.CourtNumber, c.Name, c.Description))
            .ToList();
    }

    public async Task<PricingConfigDto> GetPricingConfigAsync(CancellationToken ct = default)
    {
        var cfg = await _readRepo.GetPricingConfigAsync(ct);
        return ToPricingDto(cfg);
    }

    public async Task<ScheduleResponseDto> GetScheduleAsync(
        DateOnly? playDate,
        Guid? currentUserId = null,
        int? courtId = null,
        CancellationToken ct = default)
    {
        var nowUtc = _clock.Now;
        var todayVn = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(nowUtc, VietnamZone).DateTime);
        var targetDate = playDate ?? todayVn;

        if (targetDate > todayVn.AddDays(_maxAdvanceDays))
            throw new DomainException(
                ErrorCodes.InvalidInput,
                $"Chỉ được xem và đặt sân trước tối đa {_maxAdvanceDays} ngày.");

        var pricing = await _readRepo.GetPricingConfigAsync(ct);
        var courts = await _readRepo.ListCourtsAsync(ct);
        var activeSlots = await _readRepo.GetActiveSlotKeysAsync(targetDate, ct);

        // Xác định gói áp dụng tại ngày chơi (BR-005): chưa đăng nhập thì Gói Thường
        var tier = MembershipTier.Free;
        if (currentUserId.HasValue)
        {
            var profile = await _readRepo.FindUserProfileAsync(currentUserId.Value, ct);
            if (profile is not null)
                tier = profile.TierOn(targetDate, VietnamZone);
        }

        var filteredCourts = courts
            .Where(c => !courtId.HasValue || c.Id == courtId.Value)
            .OrderBy(c => c.CourtNumber)
            .Select(court => BuildCourtSchedule(court, targetDate, pricing, activeSlots, tier, nowUtc))
            .ToList();

        return new ScheduleResponseDto(
            targetDate,
            tier == MembershipTier.Pro ? "PRO" : "FREE",
            ToPricingDto(pricing),
            filteredCourts);
    }

    private static CourtScheduleDto BuildCourtSchedule(
        Court court,
        DateOnly playDate,
        SystemPricingConfig pricing,
        IReadOnlySet<(int CourtId, short SlotHour)> activeSlots,
        MembershipTier tier,
        DateTimeOffset nowUtc)
    {
        var slots = new List<ScheduleSlotDto>(Math.Max(0, pricing.CloseHour - pricing.OpenHour));

        for (var hour = pricing.OpenHour; hour < pricing.CloseHour; hour++)
        {
            var slotStartUtc = new DateTimeOffset(playDate.Year, playDate.Month, playDate.Day, hour, 0, 0, VietnamOffset)
                .ToUniversalTime();

            string status;
            if (activeSlots.Contains((court.Id, (short)hour)))
                status = SlotBooked;
            else if (slotStartUtc <= nowUtc)
                status = SlotPast;
            else
                status = SlotAvailable;

            var isPeak = hour >= pricing.PeakStartHour && hour < pricing.PeakEndHour;
            var regularPrice = isPeak ? pricing.PeakPriceFree : pricing.NormalPriceFree;
            var proPrice = isPeak ? pricing.PeakPricePro : pricing.NormalPricePro;
            var unitPrice = tier == MembershipTier.Pro ? proPrice : regularPrice;

            slots.Add(new ScheduleSlotDto(
                hour,
                $"{hour:D2}:00 - {hour + 1:D2}:00",
                status,
                isPeak,
                unitPrice,
                regularPrice,
                proPrice));
        }

        return new CourtScheduleDto(court.Id, court.CourtNumber, court.Name, court.Description, slots);
    }

    private static PricingConfigDto ToPricingDto(SystemPricingConfig cfg) => new(
        cfg.OpenHour,
        cfg.CloseHour,
        cfg.PeakStartHour,
        cfg.PeakEndHour,
        cfg.NormalPriceFree,
        cfg.PeakPriceFree,
        cfg.NormalPricePro,
        cfg.PeakPricePro,
        cfg.ProPlanPrice,
        cfg.ProDurationDays,
        cfg.UpdatedAt);
}
