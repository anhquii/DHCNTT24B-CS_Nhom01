using Moq;
using SportHub.Application.Abstractions;
using SportHub.Application.Common;
using SportHub.Application.Exceptions;
using SportHub.Application.Features.Uc01Auth;
using SportHub.Application.Features.Uc06ProMembership;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Application.Features.Wallet;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.ValueObjects;

namespace SportHub.Tests.Unit;

/// <summary>
/// Unit test tầng Application bằng Moq cho các UseCase Khách hàng (UC-01/02, UC-06, UC-07, UC-08)
/// theo mẫu Arrange-Act-Assert (04-Thiet-ke-ky-thuat mục 6).
/// </summary>
public class CustomerUseCaseMoqTests
{
    private static readonly DateTimeOffset FixedNow = new(2026, 12, 20, 8, 0, 0, TimeSpan.Zero);

    private static IClock CreateClock(DateTimeOffset? now = null)
    {
        var clock = new Mock<IClock>();
        clock.SetupGet(c => c.Now).Returns(now ?? FixedNow);
        return clock.Object;
    }

    // ──────────────────────── UC-01 / UC-02: AuthUseCase ────────────────────────

    [Fact]
    public async Task Login_WrongPassword_ThrowsE012InvalidCredentials()
    {
        // Arrange
        var account = new Account(Guid.NewGuid(), EmailAddress.Create("a@sporthub.vn"), PhoneNumber.Create("0912345678"), UserRole.Customer);
        var accounts = new Mock<IAccountService>();
        accounts.Setup(a => a.FindByPhoneAsync(It.IsAny<PhoneNumber>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(account);
        accounts.Setup(a => a.CheckPasswordAsync(account.Id, "SaiPass1", It.IsAny<CancellationToken>()))
            .ReturnsAsync(PasswordCheckResult.Failed);

        var sut = new AuthUseCase(
            accounts.Object,
            Mock.Of<IUserProfileRepository>(),
            Mock.Of<ITokenService>(),
            Mock.Of<IRefreshTokenRepository>(),
            Mock.Of<IUnitOfWork>(),
            CreateClock());

        // Act & Assert
        var ex = await Assert.ThrowsAsync<DomainException>(() => sut.LoginAsync(new LoginCommand("0912345678", "SaiPass1")));
        Assert.Equal(ErrorCodes.InvalidCredentials, ex.Code);
    }

    [Fact]
    public async Task Login_AccountLockedOut_ThrowsE016()
    {
        // Arrange
        var account = new Account(Guid.NewGuid(), EmailAddress.Create("lock@sporthub.vn"), PhoneNumber.Create("0912345679"), UserRole.Customer);
        var accounts = new Mock<IAccountService>();
        accounts.Setup(a => a.FindByEmailAsync(It.IsAny<EmailAddress>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(account);
        accounts.Setup(a => a.CheckPasswordAsync(account.Id, It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(PasswordCheckResult.LockedOut);

        var sut = new AuthUseCase(
            accounts.Object,
            Mock.Of<IUserProfileRepository>(),
            Mock.Of<ITokenService>(),
            Mock.Of<IRefreshTokenRepository>(),
            Mock.Of<IUnitOfWork>(),
            CreateClock());

        // Act & Assert
        var ex = await Assert.ThrowsAsync<DomainException>(() => sut.LoginAsync(new LoginCommand("lock@sporthub.vn", "MatKhau123")));
        Assert.Equal(ErrorCodes.AccountLockedOut, ex.Code);
    }

    [Fact]
    public async Task Register_DuplicatePhone_ThrowsAccountAlreadyExists()
    {
        // Arrange
        var existing = new Account(Guid.NewGuid(), EmailAddress.Create("dup@sporthub.vn"), PhoneNumber.Create("0988777666"), UserRole.Customer);
        var accounts = new Mock<IAccountService>();
        accounts.Setup(a => a.FindByPhoneAsync(It.IsAny<PhoneNumber>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var sut = new AuthUseCase(
            accounts.Object,
            Mock.Of<IUserProfileRepository>(),
            Mock.Of<ITokenService>(),
            Mock.Of<IRefreshTokenRepository>(),
            Mock.Of<IUnitOfWork>(),
            CreateClock());

        // Act & Assert
        await Assert.ThrowsAsync<AccountAlreadyExistsException>(() =>
            sut.RegisterAsync(new RegisterCommand("Khách Trùng", "0988777666", "new@sporthub.vn", "MatKhau123")));
    }

    [Fact]
    public async Task Refresh_ReusedRevokedToken_RevokesAllActiveTokensAndThrowsE017()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var revokedToken = RefreshToken.Issue(userId, "hash-old", FixedNow.AddDays(-1), TimeSpan.FromDays(7));
        revokedToken.Revoke(FixedNow.AddHours(-1));
        var activeSibling = RefreshToken.Issue(userId, "hash-sibling", FixedNow.AddHours(-1), TimeSpan.FromDays(7));

        var refreshRepo = new Mock<IRefreshTokenRepository>();
        refreshRepo.Setup(r => r.FindByHashForUpdateAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(revokedToken);
        refreshRepo.Setup(r => r.ListActiveByUserAsync(userId, FixedNow, It.IsAny<CancellationToken>()))
            .ReturnsAsync([activeSibling]);

        var uow = new Mock<IUnitOfWork>();
        var sut = new AuthUseCase(
            Mock.Of<IAccountService>(),
            Mock.Of<IUserProfileRepository>(),
            Mock.Of<ITokenService>(),
            refreshRepo.Object,
            uow.Object,
            CreateClock());

        // Act & Assert
        var ex = await Assert.ThrowsAsync<DomainException>(() => sut.RefreshAsync("raw-reused-token"));
        Assert.Equal(ErrorCodes.SessionExpired, ex.Code);
        Assert.False(activeSibling.IsActive(FixedNow));
        uow.Verify(u => u.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Logout_ActiveToken_RevokesAndCommits()
    {
        // Arrange
        var token = RefreshToken.Issue(Guid.NewGuid(), "hash-active", FixedNow.AddHours(-1), TimeSpan.FromDays(7));
        var refreshRepo = new Mock<IRefreshTokenRepository>();
        refreshRepo.Setup(r => r.FindByHashForUpdateAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(token);
        var uow = new Mock<IUnitOfWork>();

        var sut = new AuthUseCase(
            Mock.Of<IAccountService>(),
            Mock.Of<IUserProfileRepository>(),
            Mock.Of<ITokenService>(),
            refreshRepo.Object,
            uow.Object,
            CreateClock());

        // Act
        await sut.LogoutAsync("raw-active-token");

        // Assert
        Assert.False(token.IsActive(FixedNow));
        uow.Verify(u => u.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    // ──────────────────────── UC-06: ProMembershipUseCase ────────────────────────

    [Fact]
    public async Task ProConfirm_DuplicateQrReference_ReturnsExistingReceiptIdempotently()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var user = new User(userId, "Khách Pro", FixedNow.AddDays(-10));
        var existingReceipt = new ProPurchaseReceiptDto(
            Guid.NewGuid(), Guid.NewGuid(), 199_000, "QR-PRO-001", null, FixedNow.AddDays(30));

        var repo = new Mock<IProMembershipRepository>();
        repo.Setup(r => r.FindUserForUpdateAsync(userId, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        repo.Setup(r => r.FindReceiptByQrReferenceAsync(userId, "QR-PRO-001", It.IsAny<CancellationToken>()))
            .ReturnsAsync(existingReceipt);

        var uow = new Mock<IUnitOfWork>();
        var sut = new ProMembershipUseCase(
            repo.Object, Mock.Of<IWalletRepository>(), uow.Object, Mock.Of<IEventPublisher>(), CreateClock());

        // Act
        var result = await sut.ConfirmPaymentAsync(userId, "QR-PRO-001");

        // Assert
        Assert.Equal(existingReceipt, result);
        repo.Verify(r => r.AddMembershipOrderAsync(It.IsAny<MembershipOrder>(), It.IsAny<CancellationToken>()), Times.Never);
        repo.Verify(r => r.AddPaymentTransactionAsync(It.IsAny<PaymentTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
        uow.Verify(u => u.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ProConfirm_QrReferenceExceeding64Chars_ThrowsE018()
    {
        // Arrange
        var sut = new ProMembershipUseCase(
            Mock.Of<IProMembershipRepository>(),
            Mock.Of<IWalletRepository>(),
            Mock.Of<IUnitOfWork>(),
            Mock.Of<IEventPublisher>(),
            CreateClock());

        // Act & Assert
        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            sut.ConfirmPaymentAsync(Guid.NewGuid(), new string('X', 65)));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    // ──────────────────────── UC-07 & UC-08: Bookings & Cancel ────────────────────────

    [Theory]
    [InlineData(0, 10)]
    [InlineData(-1, 10)]
    [InlineData(1, 0)]
    [InlineData(1, 51)]
    public async Task ListMyBookings_InvalidPagination_ThrowsE018(int page, int pageSize)
    {
        // Arrange
        var sut = new MyBookingsUseCase(Mock.Of<IMyBookingsReadRepository>(), CreateClock());

        // Act & Assert
        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            sut.ListMyBookingsAsync(Guid.NewGuid(), page, pageSize));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public async Task ListMyBookings_ValidPage_ReturnsPagedResult()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var repo = new Mock<IMyBookingsReadRepository>();
        repo.Setup(r => r.ListByUserAsync(userId, 2, 10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new PagedResult<BookingOrder>([], 2, 10, 15));
        repo.Setup(r => r.GetCourtNamesAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Dictionary<int, string>());

        var sut = new MyBookingsUseCase(repo.Object, CreateClock());

        // Act
        var result = await sut.ListMyBookingsAsync(userId, 2, 10);

        // Assert
        Assert.Equal(2, result.Page);
        Assert.Equal(10, result.PageSize);
        Assert.Equal(15, result.TotalCount);
        Assert.Empty(result.Items);
    }

    [Fact]
    public async Task PreviewCancel_UsesReadOnlyQuery_AndThrowsE009ForNonOwner()
    {
        // Arrange
        var ownerId = Guid.NewGuid();
        var strangerId = Guid.NewGuid();
        var orderId = Guid.NewGuid();

        var order = (BookingOrder)Activator.CreateInstance(typeof(BookingOrder), nonPublic: true)!;
        typeof(BookingOrder).GetProperty(nameof(BookingOrder.Id))!.SetValue(order, orderId);
        typeof(BookingOrder).GetProperty(nameof(BookingOrder.UserId))!.SetValue(order, ownerId);

        var repo = new Mock<ICancelBookingRepository>();
        repo.Setup(r => r.FindOrderReadOnlyAsync(orderId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(order);

        var sut = new CancelBookingUseCase(
            repo.Object,
            Mock.Of<IWalletRepository>(),
            Mock.Of<IUnitOfWork>(),
            Mock.Of<IEventPublisher>(),
            CreateClock());

        // Act & Assert
        var ex = await Assert.ThrowsAsync<DomainException>(() => sut.PreviewCancelAsync(strangerId, orderId));
        Assert.Equal(ErrorCodes.Forbidden, ex.Code);
        repo.Verify(r => r.FindOrderReadOnlyAsync(orderId, It.IsAny<CancellationToken>()), Times.Once);
        repo.Verify(r => r.FindOrderForUpdateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
