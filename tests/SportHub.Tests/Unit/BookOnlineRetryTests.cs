using Moq;
using SportHub.Application.Abstractions;
using SportHub.Application.Exceptions;
using SportHub.Application.Features.Uc04BookOnline;
using SportHub.Domain.Entities;

namespace SportHub.Tests.Unit;

/// <summary>Trùng mã nhận sân thì tự sinh mã khác, không báo khách (file 04 mục 4).</summary>
public class BookOnlineRetryTests
{
    private readonly Mock<IUnitOfWork> _uow = new();

    private Task<BookingOrder> CreateAsync()
    {
        var user = new User(Guid.NewGuid(), "Khách test", DateTimeOffset.UnixEpoch);
        var bookings = new Mock<IBookingRepository>();
        bookings.Setup(b => b.FindUserAsync(user.Id, default)).ReturnsAsync(user);
        bookings.Setup(b => b.GetCourtNumbersAsync(default)).ReturnsAsync(new Dictionary<int, int> { [1] = 1 });
        bookings.Setup(b => b.ListActiveSlotsAsync(It.IsAny<DateOnly>(), default)).ReturnsAsync([]);
        bookings.Setup(b => b.GetPricingConfigAsync(default)).ReturnsAsync(new SystemPricingConfig(
            1, 8, 22, 17, 21, 80_000, 120_000, 50_000, 80_000, 199_000, 30, DateTimeOffset.UnixEpoch));
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(new DateTimeOffset(2027, 1, 1, 0, 0, 0, TimeSpan.Zero));

        return new BookOnlineUseCase(bookings.Object, Mock.Of<IAccountLock>(), _uow.Object,
                Mock.Of<IQrSigner>(), Mock.Of<IEventPublisher>(), clock.Object)
            .CreateAsync(user.Id, new DateOnly(2027, 1, 10), [new CourtSelection(1, [18])], payInFull: true, "QR", DateTimeOffset.UnixEpoch);
    }

    [Fact]
    public async Task CreateAsync_CheckInCodeTakenOnce_RetriesAndSucceeds()
    {
        _uow.SetupSequence(u => u.CommitAsync(default))
            .ThrowsAsync(new CheckInCodeTakenException()).Returns(Task.CompletedTask);

        Assert.NotNull(await CreateAsync());
        _uow.Verify(u => u.BeginTransactionAsync(default), Times.Exactly(2));
        _uow.Verify(u => u.RollbackAsync(default), Times.Once);
    }

    [Fact]
    public async Task CreateAsync_CheckInCodeAlwaysTaken_GivesUp()
    {
        _uow.Setup(u => u.CommitAsync(default)).ThrowsAsync(new CheckInCodeTakenException());

        await Assert.ThrowsAsync<CheckInCodeTakenException>(CreateAsync);
        _uow.Verify(u => u.BeginTransactionAsync(default), Times.Exactly(BookOnlineUseCase.MaxAttempts));
    }
}
