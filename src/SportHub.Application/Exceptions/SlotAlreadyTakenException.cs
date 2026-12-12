using SportHub.Domain.Errors;

namespace SportHub.Application.Exceptions;

/// <summary>
/// Ô giờ vừa bị đơn khác chốt (BR-003). Infrastructure ném khi CSDL báo vi phạm
/// <c>ux_booking_slot_active</c>; API trả <c>E-SportHub-005</c>.
/// </summary>
public class SlotAlreadyTakenException : DomainException
{
    public SlotAlreadyTakenException(Exception? inner = null)
        : base(ErrorCodes.ConcurrentBookingConflict)
    {
        if (inner is not null) Data["inner"] = inner.Message;
    }
}