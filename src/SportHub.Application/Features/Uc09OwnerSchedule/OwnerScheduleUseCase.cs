using System.Text.Json;
using SportHub.Application.Abstractions;
using SportHub.Domain.Common;
using SportHub.Domain.Policies.TimePolicy;

namespace SportHub.Application.Features.Uc09OwnerSchedule;

/// <summary>UC-09 Xem lịch điều phối sân (FR-010).</summary>
public class OwnerScheduleUseCase
{
    private static readonly OnlineTimePolicy OnlineTime = new();
    private static readonly CounterTimePolicy CounterTime = new();

    private readonly IOwnerScheduleRepository _schedule;
    private readonly IBookingRepository _bookings;
    private readonly IClock _clock;

    public OwnerScheduleUseCase(IOwnerScheduleRepository schedule, IBookingRepository bookings, IClock clock)
    {
        _schedule = schedule;
        _bookings = bookings;
        _clock = clock;
    }

    /// <param name="date">Ngày cần xem; để trống là hôm nay theo giờ Việt Nam.</param>
    public async Task<OwnerScheduleGrid> GetAsync(DateOnly? date, CancellationToken ct = default)
    {
        var now = _clock.Now;
        var playDate = date ?? VietnamTime.DateOf(now);
        var config = await _bookings.GetPricingConfigAsync(ct);
        var courts = await _schedule.ListCourtsAsync(ct);
        var booked = BookedSlots(await _schedule.ListOrdersOnCourtAsync(playDate, ct));
        var openHours = Enumerable.Range(config.OpenHour, config.CloseHour - config.OpenHour).ToList();

        return new OwnerScheduleGrid(playDate, courts.Select(court => new OwnerCourt(
            court.Id, court.CourtNumber, court.Name,
            // Thêm giờ có đơn cũ: đổi giờ mở cửa xong đơn đã đặt vẫn phải hiện
            openHours.Union(booked.Keys.Where(k => k.CourtId == court.Id).Select(k => k.Hour)).Order()
                .Select(hour => booked.TryGetValue((court.Id, hour), out var booking)
                    ? new OwnerSlot(hour, "BOOKED", booking)
                    : new OwnerSlot(hour, EmptyStatus(playDate, hour, now), null))
                .ToList())).ToList());
    }

    private static string EmptyStatus(DateOnly playDate, int hour, DateTimeOffset now)
        => OnlineTime.IsBookable(playDate, hour, now) ? "AVAILABLE"
            : CounterTime.IsBookable(playDate, hour, now) ? "ONGOING"
            : "PAST";

    private static Dictionary<(int CourtId, int Hour), OwnerBooking> BookedSlots(IEnumerable<OrderWithCustomer> orders)
    {
        var booked = new Dictionary<(int CourtId, int Hour), OwnerBooking>();
        foreach (var (order, customerName) in orders)
        foreach (var item in order.Items)
        {
            var booking = new OwnerBooking(order.Id, item.Id, customerName, order.CheckInCode,
                JsonNamingPolicy.SnakeCaseUpper.ConvertName(item.ItemStatus.ToString()),
                item.StartTime, item.EndTime, item.Remaining, item.ItemPaidAmount);
            foreach (var slot in item.Slots.Where(s => s.IsActiveSlot))
                booked.Add((slot.CourtId, slot.SlotHour), booking);
        }
        return booked;
    }
}
