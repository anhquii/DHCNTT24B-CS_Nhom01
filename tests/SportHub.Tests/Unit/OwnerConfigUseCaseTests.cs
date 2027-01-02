using Moq;
using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc14OwnerConfig;
using SportHub.Domain.Entities;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;

namespace SportHub.Tests.Unit;

/// <summary>Kiểm đơn vị UC-14: ràng buộc giá bội 1.000đ (E-014), khung giờ hợp lệ và phát sự kiện AuditLog.</summary>
public class OwnerConfigUseCaseTests
{
    private static readonly DateTimeOffset FixedNow = new(2026, 12, 15, 7, 0, 0, TimeSpan.Zero);

    private static SystemPricingConfig DefaultConfig() => new(
        id: 1, openHour: 8, closeHour: 22, peakStartHour: 17, peakEndHour: 21,
        normalPriceFree: 80_000, peakPriceFree: 120_000,
        normalPricePro: 50_000, peakPricePro: 80_000,
        proPlanPrice: 199_000, proDurationDays: 30,
        updatedAt: FixedNow.AddDays(-1));

    [Theory]
    [InlineData(0, 120_000, 50_000, 80_000, 199_000)]
    [InlineData(-10_000, 120_000, 50_000, 80_000, 199_000)]
    [InlineData(80_500, 120_000, 50_000, 80_000, 199_000)]
    [InlineData(80_000, 120_100, 50_000, 80_000, 199_000)]
    [InlineData(80_000, 120_000, 50_000, 80_000, 199_500)]
    public void ValidatePricingInput_NonPositiveOrNotMultipleOf1000_ThrowsInvalidPrice(
        int normalFree, int peakFree, int normalPro, int peakPro, int proPlan)
    {
        var input = new UpdatePricingConfigInput(8, 22, 17, 21, normalFree, peakFree, normalPro, peakPro, proPlan, 30);
        var ex = Assert.Throws<DomainException>(() => OwnerConfigUseCase.ValidatePricingInput(input));
        Assert.Equal(ErrorCodes.InvalidPrice, ex.Code);
    }

    [Theory]
    [InlineData(22, 8, 17, 21, 50_000, 80_000, 30)]  // open >= close
    [InlineData(8, 22, 6, 21, 50_000, 80_000, 30)]   // peakStart < open
    [InlineData(8, 22, 17, 23, 50_000, 80_000, 30)]  // peakEnd > close
    [InlineData(8, 22, 20, 18, 50_000, 80_000, 30)]  // peakStart >= peakEnd
    [InlineData(8, 22, 17, 21, 90_000, 80_000, 30)]  // pro normal > free normal
    [InlineData(8, 22, 17, 21, 50_000, 130_000, 30)] // pro peak > free peak
    [InlineData(8, 22, 17, 21, 50_000, 80_000, 0)]   // duration <= 0
    public void ValidatePricingInput_InvalidHoursOrProRules_ThrowsInvalidInput(
        int open, int close, int peakStart, int peakEnd, int normalPro, int peakPro, int durationDays)
    {
        var input = new UpdatePricingConfigInput(open, close, peakStart, peakEnd, 80_000, 120_000, normalPro, peakPro, 199_000, durationDays);
        var ex = Assert.Throws<DomainException>(() => OwnerConfigUseCase.ValidatePricingInput(input));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public async Task UpdatePricingConfigAsync_WhenNotUnderMaintenance_ThrowsMaintenanceRequired()
    {
        var cfg = DefaultConfig(); // IsUnderMaintenance == false
        var repo = new Mock<IOwnerConfigRepository>();
        repo.Setup(r => r.GetPricingConfigAsync(It.IsAny<CancellationToken>())).ReturnsAsync(cfg);

        var sut = new OwnerConfigUseCase(
            repo.Object,
            Mock.Of<IUnitOfWork>(),
            Mock.Of<IEventPublisher>(),
            Mock.Of<IAuditLogWriter>(),
            Mock.Of<IClock>());

        var input = new UpdatePricingConfigInput(8, 22, 17, 21, 90_000, 130_000, 60_000, 90_000, 219_000, 30);

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            sut.UpdatePricingConfigAsync(Guid.NewGuid(), input));
        Assert.Equal(ErrorCodes.MaintenanceRequired, ex.Code);
    }

    [Fact]
    public async Task UpdateCourtAsync_WhenNotUnderMaintenance_ThrowsMaintenanceRequired()
    {
        var cfg = DefaultConfig(); // IsUnderMaintenance == false
        var repo = new Mock<IOwnerConfigRepository>();
        repo.Setup(r => r.GetPricingConfigAsync(It.IsAny<CancellationToken>())).ReturnsAsync(cfg);
        repo.Setup(r => r.FindCourtByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Court(1, 1, "Sân 1", null));

        var sut = new OwnerConfigUseCase(
            repo.Object,
            Mock.Of<IUnitOfWork>(),
            Mock.Of<IEventPublisher>(),
            Mock.Of<IAuditLogWriter>(),
            Mock.Of<IClock>());

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            sut.UpdateCourtAsync(Guid.NewGuid(), 1, new UpdateCourtInput("Sân 1 Mới", "Mô tả")));
        Assert.Equal(ErrorCodes.MaintenanceRequired, ex.Code);
    }

    [Fact]
    public async Task UpdatePricingConfigAsync_ValidInput_UpdatesEntityPublishesEventAndSaves()
    {
        var cfg = DefaultConfig();
        cfg.StartMaintenance(new DateTimeOffset(2026, 12, 15, 23, 0, 0, TimeSpan.FromHours(7)).ToUniversalTime());
        var repo = new Mock<IOwnerConfigRepository>();
        repo.Setup(r => r.GetPricingConfigAsync(It.IsAny<CancellationToken>())).ReturnsAsync(cfg);

        var uow = new Mock<IUnitOfWork>();
        var events = new Mock<IEventPublisher>();
        var audit = new Mock<IAuditLogWriter>();
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(FixedNow);

        var sut = new OwnerConfigUseCase(repo.Object, uow.Object, events.Object, audit.Object, clock.Object);
        var ownerId = Guid.NewGuid();
        var input = new UpdatePricingConfigInput(7, 23, 17, 21, 90_000, 130_000, 60_000, 90_000, 219_000, 30);

        var result = await sut.UpdatePricingConfigAsync(ownerId, input);

        Assert.Equal(7, result.OpenHour);
        Assert.Equal(23, result.CloseHour);
        Assert.Equal(90_000, result.NormalPriceFree);
        Assert.Equal(219_000, result.ProPlanPrice);
        Assert.Equal(FixedNow, result.UpdatedAt);

        events.Verify(e => e.PublishAsync(
            It.Is<PricingConfigChanged>(ev =>
                ev.ActorUserId == ownerId &&
                ev.OldValueJson.Contains("80000") &&
                ev.NewValueJson.Contains("90000")),
            It.IsAny<CancellationToken>()), Times.Once);
        uow.Verify(u => u.BeginTransactionAsync(It.IsAny<CancellationToken>()), Times.Once);
        uow.Verify(u => u.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task UpdateCourtAsync_EmptyName_ThrowsInvalidInput()
    {
        var sut = new OwnerConfigUseCase(
            Mock.Of<IOwnerConfigRepository>(),
            Mock.Of<IUnitOfWork>(),
            Mock.Of<IEventPublisher>(),
            Mock.Of<IAuditLogWriter>(),
            Mock.Of<IClock>());

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            sut.UpdateCourtAsync(Guid.NewGuid(), 1, new UpdateCourtInput("   ", "desc")));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }
}
