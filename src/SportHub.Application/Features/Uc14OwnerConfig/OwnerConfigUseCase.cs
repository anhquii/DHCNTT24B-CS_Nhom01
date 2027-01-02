using System.Text.Json;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;

namespace SportHub.Application.Features.Uc14OwnerConfig;

/// <summary>UC-14 Cấu hình thông tin sân, khung giờ và bảng giá hệ thống (FR-009, BR-004, E-SportHub-014).</summary>
public class OwnerConfigUseCase
{
    private readonly IOwnerConfigRepository _repo;
    private readonly IUnitOfWork _uow;
    private readonly IEventPublisher _events;
    private readonly IAuditLogWriter _audit;
    private readonly IClock _clock;

    public OwnerConfigUseCase(
        IOwnerConfigRepository repo,
        IUnitOfWork uow,
        IEventPublisher events,
        IAuditLogWriter audit,
        IClock clock)
    {
        _repo = repo;
        _uow = uow;
        _events = events;
        _audit = audit;
        _clock = clock;
    }

    public async Task<IReadOnlyList<OwnerCourtDto>> GetCourtsAsync(CancellationToken ct = default)
    {
        var courts = await _repo.GetCourtsAsync(ct);
        return courts.Select(ToCourtDto).ToList();
    }

    public async Task<OwnerCourtDto?> UpdateCourtAsync(
        Guid actorUserId, int courtId, UpdateCourtInput input, CancellationToken ct = default)
    {
        var name = (input.Name ?? string.Empty).Trim();
        var description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim();

        if (string.IsNullOrEmpty(name) || name.Length > 50 || description is { Length: > 500 })
            throw new DomainException(ErrorCodes.InvalidInput);

        var cfg = await _repo.GetPricingConfigAsync(ct);
        cfg.EnsureUnderMaintenance();

        var court = await _repo.FindCourtByIdAsync(courtId, ct);
        if (court is null) return null;

        var oldJson = JsonSerializer.Serialize(new { court.Name, court.Description });
        await _uow.BeginTransactionAsync(ct);
        try
        {
            court.Update(name, description);
            var newJson = JsonSerializer.Serialize(new { court.Name, court.Description });

            await _audit.WriteAsync(new AuditLog(
                actorUserId,
                actionType: "COURT_UPDATED",
                entityName: "court",
                entityId: court.Id.ToString(),
                oldValueJson: oldJson,
                newValueJson: newJson,
                createdAt: _clock.Now), ct);

            await _uow.CommitAsync(ct);
            return ToCourtDto(court);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<SystemPricingConfigDto> GetPricingConfigAsync(CancellationToken ct = default)
    {
        var cfg = await _repo.GetPricingConfigAsync(ct);
        return ToPricingDto(cfg);
    }

    public async Task<SystemPricingConfigDto> UpdatePricingConfigAsync(
        Guid actorUserId, UpdatePricingConfigInput input, CancellationToken ct = default)
    {
        var cfg = await _repo.GetPricingConfigAsync(ct);
        cfg.EnsureUnderMaintenance();
        ValidatePricingInput(input);

        var oldJson = SerializePricingSnapshot(cfg);

        var now = _clock.Now;
        await _uow.BeginTransactionAsync(ct);
        try
        {
            cfg.Update(
                input.OpenHour, input.CloseHour, input.PeakStartHour, input.PeakEndHour,
                input.NormalPriceFree, input.PeakPriceFree, input.NormalPricePro, input.PeakPricePro,
                input.ProPlanPrice, input.ProDurationDays, now);

            var newJson = SerializePricingSnapshot(cfg);

            await _events.PublishAsync(new PricingConfigChanged(actorUserId, oldJson, newJson, now), ct);
            await _uow.CommitAsync(ct);

            return ToPricingDto(cfg);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<SystemPricingConfigDto> StartMaintenanceAsync(CancellationToken ct = default)
    {
        var cfg = await _repo.GetPricingConfigAsync(ct);
        await _uow.BeginTransactionAsync(ct);
        try
        {
            cfg.StartMaintenance(_clock.Now);
            await _uow.CommitAsync(ct);
            return ToPricingDto(cfg);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<SystemPricingConfigDto> EndMaintenanceAsync(CancellationToken ct = default)
    {
        var cfg = await _repo.GetPricingConfigAsync(ct);
        await _uow.BeginTransactionAsync(ct);
        try
        {
            cfg.EndMaintenance();
            await _uow.CommitAsync(ct);
            return ToPricingDto(cfg);
        }
        catch
        {
            await _uow.RollbackAsync(ct);
            throw;
        }
    }

    public static void ValidatePricingInput(UpdatePricingConfigInput input)
    {
        if (!IsValidPrice(input.NormalPriceFree) ||
            !IsValidPrice(input.PeakPriceFree) ||
            !IsValidPrice(input.NormalPricePro) ||
            !IsValidPrice(input.PeakPricePro) ||
            !IsValidPrice(input.ProPlanPrice))
        {
            throw new DomainException(ErrorCodes.InvalidPrice);
        }

        if (input.OpenHour < 0 || input.CloseHour > 24 || input.OpenHour >= input.CloseHour)
            throw new DomainException(ErrorCodes.InvalidInput);

        if (input.PeakStartHour < input.OpenHour || input.PeakEndHour > input.CloseHour ||
            input.PeakStartHour >= input.PeakEndHour)
            throw new DomainException(ErrorCodes.InvalidInput);

        if (input.NormalPricePro > input.NormalPriceFree || input.PeakPricePro > input.PeakPriceFree)
            throw new DomainException(ErrorCodes.InvalidInput);

        if (input.ProDurationDays <= 0)
            throw new DomainException(ErrorCodes.InvalidInput);
    }

    private static bool IsValidPrice(int price) => price > 0 && price % 1_000 == 0;

    private static OwnerCourtDto ToCourtDto(Court c)
        => new(c.Id, c.CourtNumber, c.Name, c.Description, IsActive: true);

    private static SystemPricingConfigDto ToPricingDto(SystemPricingConfig cfg)
        => new(
            cfg.OpenHour, cfg.CloseHour, cfg.PeakStartHour, cfg.PeakEndHour,
            cfg.NormalPriceFree, cfg.PeakPriceFree, cfg.NormalPricePro, cfg.PeakPricePro,
            cfg.ProPlanPrice, cfg.ProDurationDays, cfg.UpdatedAt, cfg.IsUnderMaintenance);

    private static string SerializePricingSnapshot(SystemPricingConfig cfg)
        => JsonSerializer.Serialize(new
        {
            cfg.OpenHour,
            cfg.CloseHour,
            cfg.PeakStartHour,
            cfg.PeakEndHour,
            cfg.NormalPriceFree,
            cfg.PeakPriceFree,
            cfg.NormalPricePro,
            cfg.PeakPricePro,
            cfg.ProPlanPrice,
            cfg.ProDurationDays
        });
}
