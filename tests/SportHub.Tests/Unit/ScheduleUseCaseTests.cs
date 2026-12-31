using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc03Schedule;
using SportHub.Domain.Entities;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

/// <summary>Kiểm logic lưới 14 khung giờ 04 màu và đơn giá Thường/Pro theo BR-001, BR-004, BR-005.</summary>
public class ScheduleUseCaseTests
{
    private sealed class FakeClock(DateTimeOffset now) : IClock
    {
        public DateTimeOffset Now { get; } = now;
    }

    private sealed class InMemoryScheduleReadRepo : IScheduleReadRepository
    {
        public IReadOnlyList<Court> Courts { get; init; } =
        [
            new Court(1, 1, "Sân 1"),
            new Court(2, 2, "Sân 2"),
        ];

        public SystemPricingConfig Pricing { get; init; } = new(
            id: 1, openHour: 8, closeHour: 22, peakStartHour: 17, peakEndHour: 21,
            normalPriceFree: 80_000, peakPriceFree: 120_000,
            normalPricePro: 50_000, peakPricePro: 80_000,
            proPlanPrice: 199_000, proDurationDays: 30,
            updatedAt: DateTimeOffset.UtcNow);

        public IReadOnlySet<(int CourtId, short SlotHour)> ActiveSlots { get; init; } =
            new HashSet<(int, short)>();

        public User? UserProfile { get; init; }

        public Task<IReadOnlyList<Court>> ListCourtsAsync(CancellationToken ct = default)
            => Task.FromResult(Courts);

        public Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default)
            => Task.FromResult(Pricing);

        public Task<IReadOnlySet<(int CourtId, short SlotHour)>> GetActiveSlotKeysAsync(
            DateOnly playDate, CancellationToken ct = default)
            => Task.FromResult(ActiveSlots);

        public Task<User?> FindUserProfileAsync(Guid userId, CancellationToken ct = default)
            => Task.FromResult(UserProfile is not null && UserProfile.Id == userId ? UserProfile : null);
    }

    [Fact]
    public async Task GetSchedule_MarksPastBookedAndAvailableSlotsCorrectlyInVietnamTime()
    {
        // 10:30 giờ Việt Nam (03:30 UTC) ngày 15/12/2026:
        // - 08:00, 09:00, 10:00 đã bắt đầu (SlotStartTime <= Now) -> PAST
        // - 11:00 trở đi chưa bắt đầu -> AVAILABLE (trừ ô (1, 18) đang BOOKED)
        var nowUtc = new DateTimeOffset(2026, 12, 15, 3, 30, 0, TimeSpan.Zero);
        var repo = new InMemoryScheduleReadRepo
        {
            ActiveSlots = new HashSet<(int, short)> { (1, 18) },
        };
        var useCase = new ScheduleUseCase(repo, new FakeClock(nowUtc));

        var result = await useCase.GetScheduleAsync(new DateOnly(2026, 12, 15));

        Assert.Equal("FREE", result.AppliedTier);
        var court1 = Assert.Single(result.Courts, c => c.CourtId == 1);
        Assert.Equal(14, court1.Slots.Count);

        Assert.Equal(ScheduleUseCase.SlotPast, court1.Slots.Single(s => s.SlotHour == 8).Status);
        Assert.Equal(ScheduleUseCase.SlotPast, court1.Slots.Single(s => s.SlotHour == 10).Status);
        Assert.Equal(ScheduleUseCase.SlotAvailable, court1.Slots.Single(s => s.SlotHour == 11).Status);
        Assert.Equal(ScheduleUseCase.SlotBooked, court1.Slots.Single(s => s.SlotHour == 18).Status);
    }

    [Fact]
    public async Task GetSchedule_AppliesPeakAndNormalPricingForFreeTier()
    {
        var nowUtc = new DateTimeOffset(2026, 12, 14, 0, 0, 0, TimeSpan.Zero);
        var useCase = new ScheduleUseCase(new InMemoryScheduleReadRepo(), new FakeClock(nowUtc));

        var result = await useCase.GetScheduleAsync(new DateOnly(2026, 12, 15));
        var slots = result.Courts[0].Slots;

        // Giờ thường: 16:00 và 21:00
        Assert.False(slots.Single(s => s.SlotHour == 16).IsPeak);
        Assert.Equal(80_000, slots.Single(s => s.SlotHour == 16).UnitPrice);
        Assert.False(slots.Single(s => s.SlotHour == 21).IsPeak);
        Assert.Equal(80_000, slots.Single(s => s.SlotHour == 21).UnitPrice);

        // Giờ cao điểm: 17:00..20:00 (17 <= hour < 21)
        Assert.True(slots.Single(s => s.SlotHour == 17).IsPeak);
        Assert.Equal(120_000, slots.Single(s => s.SlotHour == 17).UnitPrice);
        Assert.True(slots.Single(s => s.SlotHour == 20).IsPeak);
        Assert.Equal(120_000, slots.Single(s => s.SlotHour == 20).UnitPrice);
    }

    [Fact]
    public async Task GetSchedule_FiltersByCourtIdWhenSpecified()
    {
        var nowUtc = new DateTimeOffset(2026, 12, 14, 0, 0, 0, TimeSpan.Zero);
        var useCase = new ScheduleUseCase(new InMemoryScheduleReadRepo(), new FakeClock(nowUtc));

        var result = await useCase.GetScheduleAsync(new DateOnly(2026, 12, 15), courtId: 2);

        var only = Assert.Single(result.Courts);
        Assert.Equal(2, only.CourtId);
    }

    [Fact]
    public async Task GetSchedule_AllowsUpToMaxAdvanceDays_AndRejectsBeyondWindow()
    {
        // Hôm nay theo giờ Việt Nam: 15/12/2026
        var nowUtc = new DateTimeOffset(2026, 12, 15, 2, 0, 0, TimeSpan.Zero);
        var useCase = new ScheduleUseCase(new InMemoryScheduleReadRepo(), new FakeClock(nowUtc), maxAdvanceDays: 7);

        // Đúng biên +7 ngày (22/12/2026) -> hợp lệ
        var boundary = await useCase.GetScheduleAsync(new DateOnly(2026, 12, 22));
        Assert.Equal(new DateOnly(2026, 12, 22), boundary.PlayDate);

        // Quá biên +8 ngày (23/12/2026) và +90 ngày (3 tháng) -> bị chặn E-SportHub-018
        var ex1 = await Assert.ThrowsAsync<DomainException>(() => useCase.GetScheduleAsync(new DateOnly(2026, 12, 23)));
        Assert.Equal(ErrorCodes.InvalidInput, ex1.Code);

        var ex2 = await Assert.ThrowsAsync<DomainException>(() => useCase.GetScheduleAsync(new DateOnly(2027, 3, 15)));
        Assert.Equal(ErrorCodes.InvalidInput, ex2.Code);
    }
}
