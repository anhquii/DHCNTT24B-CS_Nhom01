using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc11CheckIn;

/// <summary>Cổng đọc đơn để nhận sân. Chỉ tìm đơn có mã còn hiệu lực.</summary>
public interface ICheckInRepository
{
    Task<Guid?> FindOrderIdByCodeAsync(string checkInCode, CancellationToken ct = default);

    /// <summary>Đọc để xem trước, không khóa.</summary>
    Task<BookingOrder?> FindOrderAsync(Guid orderId, CancellationToken ct = default);

    /// <summary>Khóa dòng đơn tới hết giao dịch rồi mới đọc, để không chồng lên lần nhận hoặc hủy khác.</summary>
    Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default);
}
