using System.Reflection;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Policies.Refund;

namespace SportHub.Tests.Unit;

/// <summary>
/// Bộ test chung hợp đồng LSP cho mọi <see cref="IRefundPolicy"/> (file 04 mục 6)
/// và kiểm biên BR-010 (08:00:00 vs 07:59:59, mốc 15 phút, hủy lẻ vs hủy cả đơn).
/// </summary>
public class RefundPolicyTests
{
    public static IEnumerable<object[]> AllRefundPoliciesAndAmounts()
    {
        var reasons = new[] { CancelReason.Customer, CancelReason.Owner, CancelReason.NoShow };
        // (subtotal, paidAmount, hoursBeforeStart)
        var cases = new (int Subtotal, int Paid, double HoursBefore)[]
        {
            (200_000, 40_000, 12),    // cọc 20%, trước 12h
            (200_000, 40_000, 8),     // cọc 20%, đúng biên 8h
            (200_000, 40_000, 7.99),  // cọc 20%, dưới 8h
            (200_000, 200_000, 12),   // trả 100%, trước 12h
            (200_000, 200_000, 8),    // trả 100%, đúng biên 8h
            (200_000, 200_000, 7.99), // trả 100%, dưới 8h
            (200_000, 0, 10),         // chưa thu (vãng lai)
        };

        foreach (var reason in reasons)
        foreach (var c in cases)
            yield return [reason, c.Subtotal, c.Paid, c.HoursBefore];
    }

    /// <summary>Hợp đồng Liskov (LSP): mọi IRefundPolicy luôn trả số trong khoảng 0 … ItemPaidAmount.</summary>
    [Theory]
    [MemberData(nameof(AllRefundPoliciesAndAmounts))]
    public void AllPolicies_SatisfyLspContract_RefundAlwaysBetweenZeroAndPaidAmount(
        CancelReason reason, int subtotal, int paidAmount, double hoursBefore)
    {
        var start = new DateTimeOffset(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);
        var now = start.AddHours(-hoursBefore);
        var item = BuildItem(Guid.NewGuid(), courtId: 1, new DateOnly(2026, 12, 20), start, [17, 18], subtotal / 2, paidAmount);

        var policy = RefundPolicyFactory.For(reason);
        var refund = policy.CalculateRefund(item, now);

        Assert.InRange(refund, 0, paidAmount);
    }

    [Fact]
    public void CustomerCancelPolicy_AtExact8Hours_Refunds100PercentOfPaid()
    {
        var start = new DateTimeOffset(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);
        var exact8hBefore = start.AddHours(-8);
        var depositItem = BuildItem(Guid.NewGuid(), 1, new DateOnly(2026, 12, 20), start, [17, 18], 100_000, 40_000);
        var fullPaidItem = BuildItem(Guid.NewGuid(), 1, new DateOnly(2026, 12, 20), start, [17, 18], 100_000, 200_000);

        var policy = RefundPolicyFactory.For(CancelReason.Customer);

        Assert.Equal(40_000, policy.CalculateRefund(depositItem, exact8hBefore));
        Assert.Equal(200_000, policy.CalculateRefund(fullPaidItem, exact8hBefore));
    }

    [Fact]
    public void CustomerCancelPolicy_OneSecondUnder8Hours_Retains20Percent()
    {
        var start = new DateTimeOffset(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);
        var under8h = start.AddHours(-8).AddSeconds(1);
        var depositItem = BuildItem(Guid.NewGuid(), 1, new DateOnly(2026, 12, 20), start, [17, 18], 100_000, 40_000);
        var fullPaidItem = BuildItem(Guid.NewGuid(), 1, new DateOnly(2026, 12, 20), start, [17, 18], 100_000, 200_000);

        var policy = RefundPolicyFactory.For(CancelReason.Customer);

        Assert.Equal(0, policy.CalculateRefund(depositItem, under8h));
        Assert.Equal(160_000, policy.CalculateRefund(fullPaidItem, under8h));
    }

    [Fact]
    public void OwnerCancelPolicy_AlwaysRefunds100Percent_AndNoShowRetains20Percent()
    {
        var start = new DateTimeOffset(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);
        var afterStart = start.AddMinutes(20);
        var depositItem = BuildItem(Guid.NewGuid(), 1, new DateOnly(2026, 12, 20), start, [17, 18], 100_000, 40_000);
        var fullPaidItem = BuildItem(Guid.NewGuid(), 1, new DateOnly(2026, 12, 20), start, [17, 18], 100_000, 200_000);

        var ownerPolicy = RefundPolicyFactory.For(CancelReason.Owner);
        var noShowPolicy = RefundPolicyFactory.For(CancelReason.NoShow);

        Assert.Equal(40_000, ownerPolicy.CalculateRefund(depositItem, afterStart));
        Assert.Equal(200_000, ownerPolicy.CalculateRefund(fullPaidItem, afterStart));

        Assert.Equal(0, noShowPolicy.CalculateRefund(depositItem, afterStart));
        Assert.Equal(160_000, noShowPolicy.CalculateRefund(fullPaidItem, afterStart));
    }

    [Fact]
    public void BookingOrder_CancelItem_TooLateThrowsE013_AndPartialVsFullCancelUpdatesCodeActive()
    {
        var playDate = new DateOnly(2026, 12, 20);
        // 17:00 VN = 10:00 UTC
        var startUtc = new DateTimeOffset(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);
        var order = BuildOrder(Guid.NewGuid(), playDate, "012345", [
            (1, startUtc, [17, 18], 100_000, 200_000),
            (2, startUtc, [17, 18], 100_000, 40_000),
        ]);
        var item1 = order.Items.ElementAt(0);
        var item2 = order.Items.ElementAt(1);
        var policy = RefundPolicyFactory.For(CancelReason.Customer);

        // Đúng mốc -15 phút: không được hủy trực tuyến (E-013)
        var atMinus15 = startUtc.AddMinutes(-15);
        var ex = Assert.Throws<DomainException>(() => order.CancelItem(item1.Id, CancelReason.Customer, policy, atMinus15));
        Assert.Equal(ErrorCodes.CancelTooLate, ex.Code);

        // Hủy lẻ item1 lúc trước 10 giờ: hoàn 200k, giải phóng slot item1, mã nhận sân VẪN còn hiệu lực
        var before10h = startUtc.AddHours(-10);
        var refund1 = order.CancelItem(item1.Id, CancelReason.Customer, policy, before10h);
        Assert.Equal(200_000, refund1);
        Assert.Equal(ItemStatus.CancelledByUser, item1.ItemStatus);
        Assert.All(item1.Slots, s => Assert.False(s.IsActiveSlot));
        Assert.True(order.IsCodeActive);
        Assert.Equal(ItemStatus.Confirmed, order.DerivedStatus);

        // Hủy nốt item2 lúc trước 2 giờ (dưới 8h, cọc 20%): hoàn 0, mã nhận sân bị vô hiệu hóa
        var before2h = startUtc.AddHours(-2);
        var refund2 = order.CancelItem(item2.Id, CancelReason.Customer, policy, before2h);
        Assert.Equal(0, refund2);
        Assert.False(order.IsCodeActive);
        Assert.Equal(ItemStatus.CancelledByUser, order.DerivedStatus);
    }

    private static BookingOrder BuildOrder(
        Guid userId,
        DateOnly playDate,
        string checkInCode,
        IReadOnlyList<(int CourtId, DateTimeOffset StartUtc, short[] Hours, int UnitPrice, int Paid)> itemSpecs)
    {
        var order = (BookingOrder)Activator.CreateInstance(typeof(BookingOrder), nonPublic: true)!;
        var orderId = Guid.NewGuid();
        SetProp(order, nameof(BookingOrder.Id), orderId);
        SetProp(order, nameof(BookingOrder.UserId), userId);
        SetProp(order, nameof(BookingOrder.PlayDate), playDate);
        SetProp(order, nameof(BookingOrder.BookingChannel), BookingChannel.Online);
        SetProp(order, nameof(BookingOrder.AppliedTier), MembershipTier.Free);
        SetProp(order, nameof(BookingOrder.CheckInCode), checkInCode);
        SetProp(order, nameof(BookingOrder.IsCodeActive), true);
        SetProp(order, nameof(BookingOrder.CreatedAt), DateTimeOffset.UtcNow);

        var itemsField = typeof(BookingOrder).GetField("_items", BindingFlags.Instance | BindingFlags.NonPublic)!;
        var list = (List<BookingCourtItem>)itemsField.GetValue(order)!;

        foreach (var spec in itemSpecs)
            list.Add(BuildItem(orderId, spec.CourtId, playDate, spec.StartUtc, spec.Hours, spec.UnitPrice, spec.Paid));

        return order;
    }

    private static BookingCourtItem BuildItem(
        Guid orderId, int courtId, DateOnly playDate, DateTimeOffset startUtc, short[] hours, int unitPrice, int paidAmount)
    {
        var item = (BookingCourtItem)Activator.CreateInstance(typeof(BookingCourtItem), nonPublic: true)!;
        var itemId = Guid.NewGuid();
        SetProp(item, nameof(BookingCourtItem.Id), itemId);
        SetProp(item, nameof(BookingCourtItem.BookingOrderId), orderId);
        SetProp(item, nameof(BookingCourtItem.CourtId), courtId);
        SetProp(item, nameof(BookingCourtItem.StartTime), startUtc);
        SetProp(item, nameof(BookingCourtItem.EndTime), startUtc.AddHours(hours.Length));
        SetProp(item, nameof(BookingCourtItem.ItemPaidAmount), paidAmount);
        SetProp(item, nameof(BookingCourtItem.ItemStatus), ItemStatus.Confirmed);

        var slotsField = typeof(BookingCourtItem).GetField("_slots", BindingFlags.Instance | BindingFlags.NonPublic)!;
        var slots = (List<BookingSlot>)slotsField.GetValue(item)!;
        foreach (var h in hours)
        {
            var slot = (BookingSlot)Activator.CreateInstance(typeof(BookingSlot), nonPublic: true)!;
            SetProp(slot, nameof(BookingSlot.Id), Guid.NewGuid());
            SetProp(slot, nameof(BookingSlot.BookingCourtItemId), itemId);
            SetProp(slot, nameof(BookingSlot.CourtId), courtId);
            SetProp(slot, nameof(BookingSlot.PlayDate), playDate);
            SetProp(slot, nameof(BookingSlot.SlotHour), h);
            SetProp(slot, nameof(BookingSlot.AppliedUnitPrice), unitPrice);
            SetProp(slot, nameof(BookingSlot.IsActiveSlot), true);
            slots.Add(slot);
        }

        return item;
    }

    private static void SetProp(object target, string name, object? value)
        => target.GetType().GetProperty(name, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)!
            .SetValue(target, value);
}
