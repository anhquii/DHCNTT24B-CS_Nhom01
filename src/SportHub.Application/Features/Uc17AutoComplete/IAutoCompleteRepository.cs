using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc17AutoComplete;

/// <summary>Truy vấn đơn có hạng mục CHECKED_IN đã hết giờ chơi (FR-012b).</summary>
public interface IAutoCompleteRepository
{
    /// <summary>Các đơn có ít nhất 01 hạng mục CHECKED_IN với <c>EndTime &lt;= now</c>.</summary>
    Task<IReadOnlyList<Guid>> FindOrderIdsWithCompletableItemsAsync(DateTimeOffset now, CancellationToken ct = default);

    /// <summary>Khóa dòng đơn (<c>FOR UPDATE</c>) rồi đọc kèm hạng mục và ô giờ.</summary>
    Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default);
}
