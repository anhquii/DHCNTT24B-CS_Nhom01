using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc08CancelBooking;

/// <summary>Kho ghi cho UC-08 Hủy đơn / hủy lẻ hạng mục.</summary>
public interface ICancelBookingRepository
{
    Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default);
    Task AddPaymentTransactionAsync(PaymentTransaction tx, CancellationToken ct = default);
}
