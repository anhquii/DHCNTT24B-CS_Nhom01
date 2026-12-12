namespace SportHub.Domain.Entities;

/// <summary>
/// Một ô 01 giờ của hạng mục. <c>CourtId</c>, <c>PlayDate</c> lặp lại từ hạng mục có chủ đích
/// để chỉ mục duy nhất <c>ux_booking_slot_active</c> chống trùng ô (BR-003).
/// </summary>
public class BookingSlot
{
    public Guid Id { get; private set; }
    public Guid BookingCourtItemId { get; private set; }
    public int CourtId { get; private set; }
    public DateOnly PlayDate { get; private set; }

    /// <summary>Giờ bắt đầu ô theo giờ Việt Nam (8 = 08:00).</summary>
    public short SlotHour { get; private set; }

    /// <summary>Đơn giá snapshot lúc đặt (BR-004); đổi cấu hình sau không ảnh hưởng.</summary>
    public int AppliedUnitPrice { get; private set; }

    /// <summary>Chỉ bật trong giao dịch xác nhận thanh toán hoặc tạo đơn tại quầy (BR-007).</summary>
    public bool IsActiveSlot { get; private set; }

    private BookingSlot() { }

    internal BookingSlot(Guid itemId, int courtId, DateOnly playDate, short slotHour, int appliedUnitPrice)
    {
        Id = Guid.NewGuid();
        BookingCourtItemId = itemId;
        CourtId = courtId;
        PlayDate = playDate;
        SlotHour = slotHour;
        AppliedUnitPrice = appliedUnitPrice;
        IsActiveSlot = true;
    }

    internal void Release() => IsActiveSlot = false;
}