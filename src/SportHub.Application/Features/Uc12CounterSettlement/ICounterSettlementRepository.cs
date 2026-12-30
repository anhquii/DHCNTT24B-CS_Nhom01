using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc12CounterSettlement;

/// <summary>Cổng dữ liệu khi thu tiền tại quầy.</summary>
public interface ICounterSettlementRepository
{
    /// <summary>Tìm đơn chứa hạng mục, khóa dòng đơn tới hết giao dịch rồi mới đọc để không thu hai lần.</summary>
    Task<BookingOrder?> FindOrderByItemForUpdateAsync(Guid itemId, CancellationToken ct = default);

    void Add(PaymentTransaction payment);
}
