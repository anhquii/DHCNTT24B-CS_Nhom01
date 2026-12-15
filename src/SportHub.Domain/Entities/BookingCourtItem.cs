using SportHub.Domain.Enums;

namespace SportHub.Domain.Entities;

/// <summary>Một dải giờ liên tiếp trên một sân trong đơn (BR-002). Thuộc aggregate <see cref="BookingOrder"/>.</summary>
public class BookingCourtItem
{
    private readonly List<BookingSlot> _slots = new();

    public Guid Id { get; private set; }
    public Guid BookingOrderId { get; private set; }
    public int CourtId { get; private set; }
    public DateTimeOffset StartTime { get; private set; }
    public DateTimeOffset EndTime { get; private set; }
    public int ItemPaidAmount { get; private set; }
    public int RefundedAmount { get; private set; }
    public ItemStatus ItemStatus { get; private set; }
    public DateTimeOffset? CheckedInAt { get; private set; }
    public DateTimeOffset? CancelledAt { get; private set; }

    public IReadOnlyCollection<BookingSlot> Slots => _slots;

    /// <summary>Thành tiền = tổng đơn giá snapshot các ô giờ (BR-004). Không lưu.</summary>
    public int Subtotal => _slots.Sum(s => s.AppliedUnitPrice);

    /// <summary>Hạng mục chưa bị hủy.</summary>
    public bool IsActive => ItemStatus is ItemStatus.Confirmed or ItemStatus.CheckedIn or ItemStatus.Completed;

    /// <summary>Tiền còn thu (BR-012): thành tiền − đã trả khi còn hiệu lực, bằng 0 khi đã hủy. Không lưu.</summary>
    public int Remaining => IsActive ? Math.Max(0, Subtotal - ItemPaidAmount) : 0;

    private BookingCourtItem() { }

    internal BookingCourtItem(Guid orderId, int courtId, DateTimeOffset startTime, DateTimeOffset endTime)
    {
        Id = Guid.NewGuid();
        BookingOrderId = orderId;
        CourtId = courtId;
        StartTime = startTime;
        EndTime = endTime;
        ItemStatus = ItemStatus.Confirmed;
    }

    internal void AddSlot(DateOnly playDate, short slotHour, int appliedUnitPrice)
        => _slots.Add(new BookingSlot(Id, CourtId, playDate, slotHour, appliedUnitPrice));

    /// <summary>Hủy hạng mục và chỉ giải phóng các ô giờ chưa bắt đầu (<c>SlotStartTime &gt; now</c>, BR-012).</summary>
    internal void Cancel(ItemStatus targetStatus, int refundedAmount, DateTimeOffset now)
    {
        ItemStatus = targetStatus;
        RefundedAmount = refundedAmount;
        CancelledAt = now;

        var vnOffset = TimeSpan.FromHours(7);
        foreach (var slot in _slots)
        {
            var slotStartUtc = new DateTimeOffset(
                slot.PlayDate.Year, slot.PlayDate.Month, slot.PlayDate.Day,
                slot.SlotHour, 0, 0, vnOffset).ToUniversalTime();
            if (slotStartUtc > now)
                slot.Release();
        }
    }
}