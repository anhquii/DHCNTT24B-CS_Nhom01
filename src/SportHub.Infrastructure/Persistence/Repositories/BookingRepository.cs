using Microsoft.EntityFrameworkCore;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Kho đơn đặt sân bằng EF Core.</summary>
public class BookingRepository : IBookingRepository
{
    private readonly SportHubDbContext _db;

    public BookingRepository(SportHubDbContext db) => _db = db;

    public Task<User?> FindUserAsync(Guid userId, CancellationToken ct = default)
        => _db.UserProfiles.AsNoTracking().SingleOrDefaultAsync(u => u.Id == userId, ct);

    public Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default)
        => _db.SystemPricingConfigs.AsNoTracking().SingleAsync(ct);

    public async Task<IReadOnlyDictionary<int, int>> GetCourtNumbersAsync(CancellationToken ct = default)
        => await _db.Courts.ToDictionaryAsync(c => c.Id, c => c.CourtNumber, ct);

    public async Task<IReadOnlyList<ActiveSlot>> ListActiveSlotsAsync(DateOnly playDate, CancellationToken ct = default)
        => await (from slot in _db.BookingSlots
                  join item in _db.BookingCourtItems on slot.BookingCourtItemId equals item.Id
                  join order in _db.BookingOrders on item.BookingOrderId equals order.Id
                  where slot.PlayDate == playDate && slot.IsActiveSlot
                  select new ActiveSlot(slot.CourtId, slot.SlotHour, order.UserId)).ToListAsync(ct);

    public Task LockCourtsAsync(IEnumerable<int> courtIds, CancellationToken ct = default)
        => _db.Database.ExecuteSqlAsync(
            $"SELECT 1 FROM court WHERE id = ANY({courtIds.ToArray()}) ORDER BY id FOR NO KEY UPDATE", ct);

    public Task<BookingOrder?> FindOrderByQrReferenceAsync(Guid userId, string qrReference, CancellationToken ct = default)
        => _db.BookingOrders.AsNoTracking()
            .Include(o => o.Items).ThenInclude(i => i.Slots)
            .FirstOrDefaultAsync(o => o.UserId == userId
                && _db.PaymentTransactions.Any(p => p.BookingOrderId == o.Id && p.QrReference == qrReference), ct);

    public void Add(BookingOrder order, PaymentTransaction payment)
    {
        _db.BookingOrders.Add(order);
        _db.PaymentTransactions.Add(payment);
    }
}
