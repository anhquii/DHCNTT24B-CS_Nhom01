using Microsoft.Extensions.Logging;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;

namespace SportHub.Infrastructure.Persistence.Repositories;

/// <summary>Decorator ghi log việc thêm đơn rồi giao lại cho kho thật (file 04 mục 3).</summary>
public class LoggingBookingRepository : IBookingRepository
{
    private readonly IBookingRepository _inner;
    private readonly ILogger<LoggingBookingRepository> _logger;

    public LoggingBookingRepository(IBookingRepository inner, ILogger<LoggingBookingRepository> logger)
    {
        _inner = inner;
        _logger = logger;
    }

    public Task<User?> FindUserAsync(Guid userId, CancellationToken ct = default) => _inner.FindUserAsync(userId, ct);

    public Task<SystemPricingConfig> GetPricingConfigAsync(CancellationToken ct = default) => _inner.GetPricingConfigAsync(ct);

    public Task<IReadOnlyDictionary<int, int>> GetCourtNumbersAsync(CancellationToken ct = default)
        => _inner.GetCourtNumbersAsync(ct);

    public Task<IReadOnlyList<ActiveSlot>> ListActiveSlotsAsync(DateOnly playDate, CancellationToken ct = default)
        => _inner.ListActiveSlotsAsync(playDate, ct);

    public Task LockCourtsAsync(IEnumerable<int> courtIds, CancellationToken ct = default)
        => _inner.LockCourtsAsync(courtIds, ct);

    public Task<BookingOrder?> FindOrderByQrReferenceAsync(Guid userId, string qrReference, CancellationToken ct = default)
        => _inner.FindOrderByQrReferenceAsync(userId, qrReference, ct);

    public void Add(BookingOrder order, PaymentTransaction payment)
    {
        // Không ghi mã nhận sân và QR vào log
        _logger.LogInformation("Thêm đơn {OrderId}: {CourtCount} sân, ngày {PlayDate}, thu {Amount}đ",
            order.Id, order.Items.Count, order.PlayDate, payment.Amount);
        _inner.Add(order, payment);
    }
}
