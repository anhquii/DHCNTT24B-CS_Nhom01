using Moq;
using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc13OwnerCancel;
using SportHub.Application.Features.Uc16AutoCancelNoShow;
using SportHub.Application.Features.Uc17AutoComplete;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Events;

namespace SportHub.Tests.Unit;

/// <summary>Kiểm thử đơn vị cho UC-13 chủ sân hủy, UC-16 tự hủy quá hạn và UC-17 tự đóng ca.</summary>
public class OwnerCancelAndMaintenanceTests
{
    private static readonly DateOnly PlayDate = new(2027, 2, 10);
    private static readonly SystemPricingConfig Config = new(
        1, 8, 22, 17, 21, 80_000, 120_000, 50_000, 80_000, 199_000, 30, DateTimeOffset.UnixEpoch);

    private static DateTimeOffset At(int hour) => VietnamTime.SlotStart(PlayDate, hour);

    private static BookingOrder CreatePaidOrder(bool payInFull, bool checkedIn)
    {
        // checkedIn = true tạo lúc 17:50 (trong cửa sổ Check-in sớm trước 18:00)
        var order = BookingOrder.CreateWalkIn("Khách", null, PlayDate, MembershipTier.Free,
            [new CourtSelection(1, [18, 19])], Config, checkedIn ? At(18).AddMinutes(-10) : At(9));
        order.ConfirmPayment(payInFull, "100001", "qr");
        return order;
    }

    [Fact]
    public async Task OwnerCancel_CheckedInBeforeStart_RefundsFullAndPublishesRefundAndCancelEvents()
    {
        var ownerId = Guid.NewGuid();
        var order = CreatePaidOrder(payInFull: true, checkedIn: true);
        var itemId = order.Items.Single().Id;
        var repo = new Mock<IOwnerCancelRepository>();
        repo.Setup(r => r.FindOrderByItemForUpdateAsync(itemId, default)).ReturnsAsync(order);
        var events = new Mock<IEventPublisher>();
        var uow = new Mock<IUnitOfWork>();
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(At(18).AddMinutes(-5));

        var receipt = await new OwnerCancelUseCase(repo.Object, uow.Object, events.Object, clock.Object)
            .CancelAsync(itemId, ownerId);

        Assert.Equal(240_000, receipt.RefundedAmount);
        Assert.Equal("CANCELLED_BY_OWNER", receipt.OrderStatus);
        Assert.False(receipt.IsCodeActive);
        repo.Verify(r => r.Add(It.Is<PaymentTransaction>(p =>
            p.TxType == TransactionType.DepositRefund && p.Amount == 240_000 && p.BookingCourtItemId == itemId)), Times.Once);
        events.Verify(e => e.PublishAsync(It.Is<RefundIssued>(x => x.ActorUserId == ownerId && x.Amount == 240_000), default), Times.Once);
        events.Verify(e => e.PublishAsync(It.Is<ItemCancelled>(x => x.ActorUserId == ownerId && x.Reason == CancelReason.Owner), default), Times.Once);
        uow.Verify(u => u.CommitAsync(default), Times.Once);
    }

    [Fact]
    public async Task OwnerCancel_AtExactStartTime_ThrowsCancelTooLateAndRollsBack()
    {
        var order = CreatePaidOrder(payInFull: false, checkedIn: true);
        var itemId = order.Items.Single().Id;
        var repo = new Mock<IOwnerCancelRepository>();
        repo.Setup(r => r.FindOrderByItemForUpdateAsync(itemId, default)).ReturnsAsync(order);
        var uow = new Mock<IUnitOfWork>();
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(At(18));

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            new OwnerCancelUseCase(repo.Object, uow.Object, Mock.Of<IEventPublisher>(), clock.Object).CancelAsync(itemId));

        Assert.Equal(ErrorCodes.CancelTooLate, ex.Code);
        uow.Verify(u => u.RollbackAsync(default), Times.Once);
    }

    [Fact]
    public async Task OwnerCancel_CompletedItem_ThrowsInvalidInputAndRollsBack()
    {
        var order = CreatePaidOrder(payInFull: true, checkedIn: true);
        var itemId = order.Items.Single().Id;
        order.CompleteEligibleItems(At(20));

        var repo = new Mock<IOwnerCancelRepository>();
        repo.Setup(r => r.FindOrderByItemForUpdateAsync(itemId, default)).ReturnsAsync(order);
        var uow = new Mock<IUnitOfWork>();
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(At(21));

        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            new OwnerCancelUseCase(repo.Object, uow.Object, Mock.Of<IEventPublisher>(), clock.Object).CancelAsync(itemId));

        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
        uow.Verify(u => u.RollbackAsync(default), Times.Once);
    }

    [Fact]
    public async Task AutoCancelNoShow_After15Minutes_CancelsWithZeroRefundAndPublishesCancelEvent()
    {
        var order = CreatePaidOrder(payInFull: false, checkedIn: false);
        var itemId = order.Items.Single().Id;
        var repo = new Mock<IAutoCancelNoShowRepository>();
        repo.Setup(r => r.FindOrderIdsWithOverdueItemsAsync(It.IsAny<DateTimeOffset>(), default)).ReturnsAsync([order.Id]);
        repo.Setup(r => r.FindOrderForUpdateAsync(order.Id, default)).ReturnsAsync(order);
        var events = new Mock<IEventPublisher>();
        var uow = new Mock<IUnitOfWork>();
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(At(18).AddMinutes(16));

        var count = await new AutoCancelNoShowUseCase(repo.Object, uow.Object, events.Object, clock.Object).RunAsync();

        Assert.Equal(1, count);
        Assert.Equal(ItemStatus.NoShowCancelled, order.Items.Single().ItemStatus);
        Assert.Equal(0, order.Items.Single().RefundedAmount);
        Assert.False(order.IsCodeActive);
        events.Verify(e => e.PublishAsync(It.Is<ItemCancelled>(x =>
            x.ActorUserId == null && x.ItemId == itemId && x.Reason == CancelReason.NoShow && x.RefundedAmount == 0), default), Times.Once);
        events.Verify(e => e.PublishAsync(It.IsAny<RefundIssued>(), default), Times.Never);
        uow.Verify(u => u.CommitAsync(default), Times.Once);
    }

    [Fact]
    public async Task AutoComplete_CheckedInPaidAndTimeOver_CompletesItemAndDeactivatesCode()
    {
        var order = CreatePaidOrder(payInFull: true, checkedIn: true);
        var repo = new Mock<IAutoCompleteRepository>();
        repo.Setup(r => r.FindOrderIdsWithCompletableItemsAsync(It.IsAny<DateTimeOffset>(), default)).ReturnsAsync([order.Id]);
        repo.Setup(r => r.FindOrderForUpdateAsync(order.Id, default)).ReturnsAsync(order);
        var uow = new Mock<IUnitOfWork>();
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(At(20));

        var count = await new AutoCompleteUseCase(repo.Object, uow.Object, clock.Object).RunAsync();

        Assert.Equal(1, count);
        Assert.Equal(ItemStatus.Completed, order.Items.Single().ItemStatus);
        Assert.False(order.IsCodeActive);
        uow.Verify(u => u.CommitAsync(default), Times.Once);
    }

    [Fact]
    public async Task AutoComplete_CheckedInWithRemainingBalance_DoesNotComplete()
    {
        var order = CreatePaidOrder(payInFull: false, checkedIn: true);
        var repo = new Mock<IAutoCompleteRepository>();
        repo.Setup(r => r.FindOrderIdsWithCompletableItemsAsync(It.IsAny<DateTimeOffset>(), default)).ReturnsAsync([order.Id]);
        repo.Setup(r => r.FindOrderForUpdateAsync(order.Id, default)).ReturnsAsync(order);
        var uow = new Mock<IUnitOfWork>();
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(At(20));

        var count = await new AutoCompleteUseCase(repo.Object, uow.Object, clock.Object).RunAsync();

        Assert.Equal(0, count);
        Assert.Equal(ItemStatus.CheckedIn, order.Items.Single().ItemStatus);
        uow.Verify(u => u.CommitAsync(default), Times.Never);
    }
}
