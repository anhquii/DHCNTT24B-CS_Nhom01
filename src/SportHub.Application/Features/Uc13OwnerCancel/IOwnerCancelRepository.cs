using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc13OwnerCancel;

/// <summary>Đọc và ghi khi Chủ sân hủy một hạng mục sân.</summary>
public interface IOwnerCancelRepository
{
    /// <summary>Khóa dòng đơn chứa <paramref name="itemId"/> (<c>FOR UPDATE</c>) rồi đọc kèm hạng mục và ô giờ.</summary>
    Task<BookingOrder?> FindOrderByItemForUpdateAsync(Guid itemId, CancellationToken ct = default);

    void Add(PaymentTransaction payment);
}
