using SportHub.Domain.Enums;

namespace SportHub.Domain.Entities;

/// <summary>Một dải giờ liên tiếp trên một sân trong đơn (BR-002). Thuộc aggregate <see cref="BookingOrder"/>.</summary>
public class BookingCourtItem
{
    private const int DepositPercent = 20;

    /// <summary>Nhận sân được từ 15 phút trước đến 15 phút sau giờ bắt đầu (BR-009).</summary>
    private static readonly TimeSpan CheckInWindow = TimeSpan.FromMinutes(15);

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

    /// <summary>Tiền cọc 20%. Luôn là số nguyên vì đơn giá là bội số 1.000 (BR-004). Không lưu.</summary>
    public int DepositAmount => Subtotal * DepositPercent / 100;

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

    /// <summary>Khách tại quầy nhận sân luôn khi đã vào cửa sổ nhận sân hoặc ô đang diễn ra (FR-010, D-01).</summary>
    internal void CheckInIfOpen(DateTimeOffset now)
    {
        if (!IsTooEarlyToCheckIn(now)) CheckIn(now);
    }

    internal bool IsTooEarlyToCheckIn(DateTimeOffset now) => now < StartTime - CheckInWindow;

    /// <summary>Đang chờ nhận và trong cửa sổ nhận sân, tính cả hai mốc (BR-009).</summary>
    internal bool CanCheckIn(DateTimeOffset now)
        => ItemStatus == ItemStatus.Confirmed && !IsTooEarlyToCheckIn(now) && now <= StartTime + CheckInWindow;

    internal void CheckIn(DateTimeOffset now)
    {
        ItemStatus = ItemStatus.CheckedIn;
        CheckedInAt = now;
    }

    internal void RecordPayment(int amount) => ItemPaidAmount = amount;

    /// <summary>Thu nốt phần còn lại, trả về số tiền vừa thu.</summary>
    internal int CollectRemaining()
    {
        var amount = Remaining;
        ItemPaidAmount += amount;
        return amount;
    }

    /// <summary>Đã nhận sân, thu đủ và hết giờ chơi thì hoàn tất (BR-012).</summary>
    internal void CompleteIfDone(DateTimeOffset now)
    {
        if (ItemStatus == ItemStatus.CheckedIn && Remaining == 0 && now >= EndTime)
            ItemStatus = ItemStatus.Completed;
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