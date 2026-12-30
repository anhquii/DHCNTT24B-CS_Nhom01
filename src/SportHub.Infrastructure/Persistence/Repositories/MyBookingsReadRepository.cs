using Microsoft.EntityFrameworkCore;
using SportHub.Application.Common;
using SportHub.Application.Features.Uc07MyBookings;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Kho đọc đơn đặt sân của khách hàng bằng EF Core (<c>AsNoTracking</c>).</summary>
public class MyBookingsReadRepository : IMyBookingsReadRepository
{
    private readonly SportHubDbContext _db;

    public MyBookingsReadRepository(SportHubDbContext db) => _db = db;

    public async Task<PagedResult<BookingOrder>> ListByUserAsync(
        Guid userId, int page, int pageSize, CancellationToken ct = default)
    {
        var query = _db.BookingOrders
            .AsNoTracking()
            .Where(o => o.UserId == userId);

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(o => o.PlayDate)
            .ThenByDescending(o => o.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Include(o => o.Items)
                .ThenInclude(i => i.Slots)
            .AsSplitQuery()
            .ToListAsync(ct);

        return new PagedResult<BookingOrder>(items, page, pageSize, total);
    }

    public Task<BookingOrder?> FindOrderWithDetailsAsync(Guid orderId, CancellationToken ct = default)
        => _db.BookingOrders
            .AsNoTracking()
            .Include(o => o.Items)
                .ThenInclude(i => i.Slots)
            .AsSplitQuery()
            .FirstOrDefaultAsync(o => o.Id == orderId, ct);

    public async Task<IReadOnlyDictionary<int, string>> GetCourtNamesAsync(CancellationToken ct = default)
        => await _db.Courts.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name, ct);

    public async Task<IReadOnlyList<PaymentTransaction>> ListTransactionsByOrderAsync(
        Guid orderId, CancellationToken ct = default)
        => await _db.PaymentTransactions
            .AsNoTracking()
            .Where(t => t.BookingOrderId == orderId)
            .OrderBy(t => t.CreatedAt)
            .ToListAsync(ct);
}
