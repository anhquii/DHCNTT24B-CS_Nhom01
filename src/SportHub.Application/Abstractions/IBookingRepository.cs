using SportHub.Domain.Entities;

namespace SportHub.Application.Abstractions;

/// <summary>Kho đơn đặt sân dùng khi tạo đơn.</summary>
public interface IBookingRepository
{
    Task<User?> FindUserAsync(Guid userId, CancellationToken ct = default);
    Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default);

    /// <summary>Số sân (1–6) theo <c>CourtId</c>.</summary>
    Task<IReadOnlyDictionary<int, int>> GetCourtNumbersAsync(CancellationToken ct = default);

    Task<IReadOnlyList<ActiveSlot>> ListActiveSlotsAsync(DateOnly playDate, CancellationToken ct = default);

    /// <summary>
    /// Khóa các sân tới hết giao dịch, luôn theo thứ tự <c>CourtId</c>, để hai đơn gộp nhiều sân
    /// không chờ chéo nhau (deadlock). Trùng ô vẫn do chỉ mục duy nhất chặn (BR-003).
    /// </summary>
    Task LockCourtsAsync(IEnumerable<int> courtIds, CancellationToken ct = default);

    /// <summary>Đơn của khách đã trả bằng QR này, kèm hạng mục và ô giờ; chưa có thì null.</summary>
    Task<BookingOrder?> FindOrderByQrReferenceAsync(Guid userId, string qrReference, CancellationToken ct = default);

    /// <summary>Thêm đơn và chứng từ; chỉ ghi khi <see cref="IUnitOfWork.CommitAsync"/>.</summary>
    void Add(BookingOrder order, PaymentTransaction payment);
}
