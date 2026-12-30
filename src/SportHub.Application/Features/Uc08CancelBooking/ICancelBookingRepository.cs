using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc08CancelBooking;

/// <summary>Kho ghi cho UC-08 Hủy đơn / hủy lẻ hạng mục.</summary>
public interface ICancelBookingRepository
{
    /// <summary>Đọc đơn kèm hạng mục và ô giờ (chỉ đọc, không khóa dòng) để xem trước tiền hoàn.</summary>
    Task<BookingOrder?> FindOrderReadOnlyAsync(Guid orderId, CancellationToken ct = default);

    /// <summary>Khóa dòng đơn (<c>SELECT ... FOR UPDATE</c>) rồi nạp hạng mục và ô giờ để chống hoàn tiền 2 lần.</summary>
    Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default);

    Task AddPaymentTransactionAsync(PaymentTransaction tx, CancellationToken ct = default);
}
