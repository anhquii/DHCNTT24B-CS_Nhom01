using SportHub.Application.Common;
using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc07MyBookings;

/// <summary>Cổng đọc danh sách và chi tiết đơn đặt sân của khách hàng (UC-07, tách riêng theo ISP).</summary>
public interface IMyBookingsReadRepository
{
    Task<PagedResult<BookingOrder>> ListByUserAsync(Guid userId, int page, int pageSize, CancellationToken ct = default);
    Task<BookingOrder?> FindOrderWithDetailsAsync(Guid orderId, CancellationToken ct = default);
    Task<IReadOnlyDictionary<int, string>> GetCourtNamesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<PaymentTransaction>> ListTransactionsByOrderAsync(Guid orderId, CancellationToken ct = default);
}
