using Microsoft.EntityFrameworkCore;
using SportHub.Application.Features.Uc08CancelBooking;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Kho ghi cho UC-08 Hủy đơn / hủy lẻ hạng mục.</summary>
public class CancelBookingRepository : ICancelBookingRepository
{
    private readonly SportHubDbContext _db;

    public CancelBookingRepository(SportHubDbContext db) => _db = db;

    public Task<BookingOrder?> FindOrderForUpdateAsync(Guid orderId, CancellationToken ct = default)
        => _db.BookingOrders
            .Include(o => o.Items)
                .ThenInclude(i => i.Slots)
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

    public Task AddPaymentTransactionAsync(PaymentTransaction tx, CancellationToken ct = default)
    {
        _db.PaymentTransactions.Add(tx);
        return Task.CompletedTask;
    }
}
