using SportHub.Domain.Entities;

namespace SportHub.Domain.Policies.Refund;

/// <summary>
/// Strategy tính tiền hoàn cho một hạng mục (BR-010).
/// Hợp đồng (LSP): kết quả luôn nằm trong khoảng 0 … <see cref="BookingCourtItem.ItemPaidAmount"/>.
/// Các lớp cài đặt (Customer, Owner, NoShow) thuộc phần của Thành viên (UC-08).
/// </summary>
public interface IRefundPolicy
{
    /// <param name="item">Hạng mục cần hủy (đã có các ô giờ để tính thành tiền).</param>
    /// <param name="now">Thời điểm hiện tại lấy từ <c>IClock</c>, UTC.</param>
    /// <returns>Số tiền hoàn, VNĐ nguyên.</returns>
    int CalculateRefund(BookingCourtItem item, DateTimeOffset now);
}