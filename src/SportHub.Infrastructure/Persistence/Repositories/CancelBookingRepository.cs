using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Kho ghi cho UC-08 Hủy đơn / hủy lẻ hạng mục.</summary>
public class CancelBookingRepository : ICancelBookingRepository
{
    private readonly SportHubDbContext _db;

    public CancelBookingRepository(SportHubDbContext db) => _db = db;

    public Task<BookingOrder?> FindOrderReadOnlyAsync(Guid orderId, CancellationToken ct = default)
        => _db.BookingOrders
            .AsNoTracking()
            .Include(o => o.Items)
                .ThenInclude(i => i.Slots)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

    public async Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default)
    {
        // Câu 1: Khóa dòng booking_order bằng SELECT ... FOR UPDATE (không join để PostgreSQL không lỗi FOR UPDATE)
        var order = await _db.BookingOrders
            .FromSqlInterpolated($"SELECT * FROM booking_order WHERE id = {orderId} FOR UPDATE")
            .SingleOrDefaultAsync(ct);

        if (order is null)
            return null;

        // Câu 2: Nạp các hạng mục sân và ô giờ thuộc đơn đã khóa
        await _db.Entry(order)
            .Collection(o => o.Items)
            .Query()
            .Include(i => i.Slots)
            .LoadAsync(ct);

        return order;
    }

    public Task AddPaymentTransactionAsync(PaymentTransaction tx, CancellationToken ct = default)
    {
        _db.PaymentTransactions.Add(tx);
        return Task.CompletedTask;
    }
}
