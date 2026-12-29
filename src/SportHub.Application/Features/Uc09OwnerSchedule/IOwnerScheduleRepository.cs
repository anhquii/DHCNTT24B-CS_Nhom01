using SportHub.Domain.Entities;

namespace SportHub.Application.Features.Uc09OwnerSchedule;

/// <summary>Cổng đọc dữ liệu cho lịch điều phối.</summary>
public interface IOwnerScheduleRepository
{
    /// <summary>Các sân theo thứ tự số sân.</summary>
    Task<IReadOnlyList<Court>> ListCourtsAsync(CancellationToken ct = default);

    /// <summary>Các đơn còn giữ ít nhất một ô trong ngày, kèm hạng mục, ô giờ và tên khách.</summary>
    Task<IReadOnlyList<OrderWithCustomer>> ListOrdersOnCourtAsync(DateOnly playDate, CancellationToken ct = default);
}

/// <summary>Đơn kèm tên khách: tên tài khoản, hoặc tên khách vãng lai ghi tại quầy.</summary>
public sealed record OrderWithCustomer(BookingOrder Order, string? CustomerName);
