using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Domain.Entities;

/// <summary>
/// Aggregate root của đơn đặt sân. Tổng tiền, đã thu, trạng thái đơn không lưu mà suy ra
/// từ hạng mục (BR-012).
/// </summary>
public class BookingOrder
{
    private readonly List<BookingCourtItem> _items = new();

    public Guid Id { get; private set; }

    /// <summary>Rỗng với đơn vãng lai không có tài khoản.</summary>
    public Guid? UserId { get; private set; }

    public string? WalkInName { get; private set; }
    public string? WalkInPhone { get; private set; }
    public DateOnly PlayDate { get; private set; }
    public BookingChannel BookingChannel { get; private set; }
    public MembershipTier AppliedTier { get; private set; }

    /// <summary>Mã nhận sân 6 chữ số (BR-008).</summary>
    public string CheckInCode { get; private set; } = string.Empty;

    public bool IsCodeActive { get; private set; }
    public string? QrPayload { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public IReadOnlyCollection<BookingCourtItem> Items => _items;

    /// <summary>Tổng thành tiền tất cả hạng mục trong đơn (BR-012). Không lưu.</summary>
    public int TotalAmount => _items.Sum(i => i.Subtotal);

    /// <summary>Tổng số tiền đã thanh toán (BR-012). Không lưu.</summary>
    public int PaidAmount => _items.Sum(i => i.ItemPaidAmount);

    /// <summary>Tổng số tiền đã hoàn lại (BR-012). Không lưu.</summary>
    public int RefundedAmount => _items.Sum(i => i.RefundedAmount);

    /// <summary>Tổng tiền còn thu của các hạng mục còn hiệu lực (BR-012).</summary>
    public int ActiveRemainingAmount => _items.Sum(i => i.Remaining);

    /// <summary>Mọi hạng mục còn hiệu lực đã thu đủ (BR-012).</summary>
    public bool IsFullyPaid => _items.Where(i => i.IsActive).All(i => i.Remaining == 0);

    /// <summary>Trạng thái đơn dẫn xuất từ danh sách hạng mục (BR-012). Không lưu.</summary>
    public ItemStatus DerivedStatus
    {
        get
        {
            var unfinished = _items.Where(i => i.ItemStatus is ItemStatus.Confirmed or ItemStatus.CheckedIn).ToList();
            if (unfinished.Count > 0)
                return unfinished.Any(i => i.ItemStatus == ItemStatus.CheckedIn)
                    ? ItemStatus.CheckedIn
                    : ItemStatus.Confirmed;

            if (_items.Any(i => i.ItemStatus == ItemStatus.Completed)) return ItemStatus.Completed;
            if (_items.Any(i => i.ItemStatus == ItemStatus.CancelledByOwner)) return ItemStatus.CancelledByOwner;
            if (_items.Any(i => i.ItemStatus == ItemStatus.CancelledByUser)) return ItemStatus.CancelledByUser;
            return ItemStatus.NoShowCancelled;
        }
    }

    private BookingOrder() { }

    // TODO(UC-04, 09/12): BookingOrder.Create kiểm luật E-001, 003, 004, tính tiền, phát sự kiện.

    /// <summary>
    /// Hủy một hạng mục và tính tiền hoàn theo chính sách được chọn (BR-010, BR-012).
    /// Chữ ký chốt 07/12 để Thành viên viết <c>IRefundPolicy</c> (UC-08).
    /// </summary>
    /// <param name="itemId">Hạng mục cần hủy.</param>
    /// <param name="reason">Ai hủy hoặc vì sao hủy; quyết định trạng thái đích.</param>
    /// <param name="refundPolicy">Chính sách do <c>RefundPolicyFactory.For(reason)</c> chọn.</param>
    /// <param name="now">Thời điểm hiện tại từ <c>IClock</c>, UTC.</param>
    /// <returns>Số tiền hoàn, VNĐ nguyên (0 … <c>ItemPaidAmount</c>).</returns>
    public int CancelItem(Guid itemId, CancelReason reason, Policies.Refund.IRefundPolicy refundPolicy, DateTimeOffset now)
    {
        var item = _items.FirstOrDefault(i => i.Id == itemId)
            ?? throw new DomainException(ErrorCodes.InvalidInput, "Không tìm thấy hạng mục sân trong đơn.");

        ItemStatus targetStatus;
        switch (reason)
        {
            case CancelReason.Customer:
                if (item.ItemStatus != ItemStatus.Confirmed || now >= item.StartTime.AddMinutes(-15))
                    throw new DomainException(ErrorCodes.CancelTooLate);
                targetStatus = ItemStatus.CancelledByUser;
                break;

            case CancelReason.Owner:
                if (item.ItemStatus == ItemStatus.Completed || !item.IsActive)
                    throw new DomainException(ErrorCodes.InvalidInput, "Hạng mục đã hoàn tất hoặc đã hủy trước đó.");
                targetStatus = ItemStatus.CancelledByOwner;
                break;

            case CancelReason.NoShow:
                if (item.ItemStatus != ItemStatus.Confirmed || now <= item.StartTime.AddMinutes(15))
                    throw new DomainException(ErrorCodes.InvalidInput, "Hạng mục chưa quá hạn nhận sân 15 phút.");
                targetStatus = ItemStatus.NoShowCancelled;
                break;

            default:
                throw new ArgumentOutOfRangeException(nameof(reason), reason, "Lý do hủy không hợp lệ.");
        }

        var refund = Math.Clamp(refundPolicy.CalculateRefund(item, now), 0, item.ItemPaidAmount);
        item.Cancel(targetStatus, refund, now);

        // Hủy toàn bộ đơn thì vô hiệu hóa mã nhận sân; hủy lẻ thì giữ nguyên mã cho các sân còn lại (BR-008, BR-012)
        if (!_items.Any(i => i.IsActive))
            IsCodeActive = false;

        return refund;
    }
}