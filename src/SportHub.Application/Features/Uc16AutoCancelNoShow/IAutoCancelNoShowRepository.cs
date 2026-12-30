using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc16AutoCancelNoShow;

/// <summary>Truy vấn đơn có hạng mục quá hạn Check-in (FR-012a).</summary>
public interface IAutoCancelNoShowRepository
{
    /// <summary>Các đơn có ít nhất 01 hạng mục CONFIRMED với <c>StartTime &lt; cutoff</c>.</summary>
    Task<IReadOnlyList<Guid>> FindOrderIdsWithOverdueItemsAsync(DateTimeOffset cutoff, CancellationToken ct = default);

    /// <summary>Khóa dòng đơn (<c>FOR UPDATE</c>) rồi đọc kèm hạng mục và ô giờ.</summary>
    Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default);
}
