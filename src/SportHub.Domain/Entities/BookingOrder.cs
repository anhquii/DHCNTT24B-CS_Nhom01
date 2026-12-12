using SportHub.Domain.Enums;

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

    /// <summary>Tổng tiền còn thu của các hạng mục còn hiệu lực (BR-012).</summary>
    public int ActiveRemainingAmount => _items.Sum(i => i.Remaining);

    /// <summary>Mọi hạng mục còn hiệu lực đã thu đủ (BR-012).</summary>
    public bool IsFullyPaid => _items.Where(i => i.IsActive).All(i => i.Remaining == 0);

    private BookingOrder() { }

    // TODO(UC-04, 09/12): BookingOrder.Create kiểm luật E-001, 003, 004, tính tiền, phát sự kiện.

    /// <summary>
    /// Hủy một hạng mục và tính tiền hoàn theo chính sách được chọn (BR-010, BR-012).
    /// Chữ ký chốt 07/12 để Thành viên viết <c>IRefundPolicy</c> (UC-08); thân hàm cài sau.
    /// </summary>
    /// <param name="itemId">Hạng mục cần hủy.</param>
    /// <param name="reason">Ai hủy hoặc vì sao hủy; quyết định trạng thái đích.</param>
    /// <param name="refundPolicy">Chính sách do <c>RefundPolicyFactory.For(reason)</c> chọn.</param>
    /// <param name="now">Thời điểm hiện tại từ <c>IClock</c>, UTC.</param>
    /// <returns>Số tiền hoàn, VNĐ nguyên (0 … <c>ItemPaidAmount</c>).</returns>
    public int CancelItem(Guid itemId, CancelReason reason, Policies.Refund.IRefundPolicy refundPolicy, DateTimeOffset now)
        => throw new NotImplementedException("Cài đặt ở UC-08 (13/12).");
}