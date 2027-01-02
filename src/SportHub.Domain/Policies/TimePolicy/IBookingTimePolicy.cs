namespace SportHub.Domain.Policies.TimePolicy;

/// <summary>
/// Strategy kiểm ô giờ còn đặt được theo thời gian, khác nhau giữa online và quầy (BR-001, D-01).
/// Chỉ xét thời gian; ô đã có người đặt do CSDL giữ (BR-003).
/// </summary>
public interface IBookingTimePolicy
{
    /// <summary>Số ngày tối đa được đặt trước tính thêm sau hôm nay; null nếu không giới hạn (BR-001).</summary>
    int? MaxAdvanceDays { get; }

    /// <param name="playDate">Ngày chơi theo giờ Việt Nam.</param>
    /// <param name="slotHour">Giờ bắt đầu ô theo giờ Việt Nam (17 = 17:00).</param>
    /// <param name="now">Thời điểm hiện tại từ <c>IClock</c>.</param>
    bool IsBookable(DateOnly playDate, int slotHour, DateTimeOffset now);
}
