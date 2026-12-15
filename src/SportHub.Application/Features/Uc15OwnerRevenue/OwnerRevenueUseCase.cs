using SportHub.Application.Abstractions;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Application.Features.Uc15OwnerRevenue;

/// <summary>UC-15 Thống kê 03 nguồn doanh thu, hiệu suất sân và chuỗi theo ngày (FR-014, BRQ-010).</summary>
public class OwnerRevenueUseCase
{
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);
    private const int MaxRangeDays = 366;

    private readonly IOwnerRevenueReadRepository _repo;
    private readonly IClock _clock;

    public OwnerRevenueUseCase(IOwnerRevenueReadRepository repo, IClock clock)
    {
        _repo = repo;
        _clock = clock;
    }

    public async Task<OwnerRevenueReportDto> GetReportAsync(
        DateOnly? from, DateOnly? to, CancellationToken ct = default)
    {
        var todayVn = DateOnly.FromDateTime(_clock.Now.ToOffset(VietnamOffset).DateTime);
        var toDate = to ?? todayVn;
        var fromDate = from ?? toDate.AddDays(-6);

        if (fromDate > toDate || toDate.DayNumber - fromDate.DayNumber + 1 > MaxRangeDays)
            throw new DomainException(ErrorCodes.InvalidInput);

        var fromUtc = new DateTimeOffset(fromDate.ToDateTime(TimeOnly.MinValue), VietnamOffset).ToUniversalTime();
        var toUtcExclusive = new DateTimeOffset(toDate.AddDays(1).ToDateTime(TimeOnly.MinValue), VietnamOffset).ToUniversalTime();

        var snapshot = await _repo.GetSnapshotAsync(fromDate, toDate, fromUtc, toUtcExclusive, ct);
        return BuildReport(fromDate, toDate, snapshot);
    }

    public static OwnerRevenueReportDto BuildReport(
        DateOnly fromDate, DateOnly toDate, RevenueSnapshot snapshot)
    {
        var daysCount = toDate.DayNumber - fromDate.DayNumber + 1;
        var operatingHoursPerDay = snapshot.OperatingHoursPerDay > 0 ? snapshot.OperatingHoursPerDay : 14;

        int completedBookingRevenue = 0;
        int retainedDepositRevenue = 0;
        int grossBookingRevenue = 0;
        int totalRefundAmount = 0;
        int completedItems = 0;
        int cancelledItems = 0;
        int noShowItems = 0;
        int totalBookedHours = 0;

        var dailyMap = new Dictionary<DateOnly, DailyAccumulator>(daysCount);
        for (var d = fromDate; d <= toDate; d = d.AddDays(1))
            dailyMap[d] = new DailyAccumulator();

        var courtMap = snapshot.Courts.ToDictionary(c => c.Id, _ => new CourtAccumulator());
        var orderStatusMap = new Dictionary<Guid, bool>(); // true = all items cancelled

        foreach (var item in snapshot.Items)
        {
            var isCancelled = item.Status is ItemStatus.CancelledByUser or ItemStatus.CancelledByOwner or ItemStatus.NoShowCancelled;
            var isBookedHour = item.Status is ItemStatus.Confirmed or ItemStatus.CheckedIn or ItemStatus.Completed;

            if (!orderStatusMap.TryGetValue(item.OrderId, out var allCancelledSoFar))
                orderStatusMap[item.OrderId] = isCancelled;
            else
                orderStatusMap[item.OrderId] = allCancelledSoFar && isCancelled;

            dailyMap.TryGetValue(item.PlayDate, out var dayAcc);
            courtMap.TryGetValue(item.CourtId, out var courtAcc);

            if (isBookedHour)
            {
                totalBookedHours += item.SlotCount;
                if (dayAcc is not null) dayAcc.BookedHours += item.SlotCount;
                if (courtAcc is not null) courtAcc.BookedHours += item.SlotCount;
            }

            if (item.Status == ItemStatus.Completed)
            {
                completedItems++;
                var earned = Math.Max(0, item.ItemPaidAmount - item.RefundedAmount);
                completedBookingRevenue += earned;
                grossBookingRevenue += item.ItemPaidAmount;
                totalRefundAmount += item.RefundedAmount;

                if (dayAcc is not null)
                {
                    dayAcc.BookingRevenue += earned;
                    dayAcc.RefundAmount += item.RefundedAmount;
                }
                if (courtAcc is not null)
                {
                    courtAcc.GrossRevenue += item.ItemPaidAmount;
                    courtAcc.RefundAmount += item.RefundedAmount;
                }
            }
            else if (isCancelled)
            {
                if (item.Status == ItemStatus.NoShowCancelled) noShowItems++;
                else cancelledItems++;

                var retained = Math.Max(0, item.ItemPaidAmount - item.RefundedAmount);
                retainedDepositRevenue += retained;
                grossBookingRevenue += item.ItemPaidAmount;
                totalRefundAmount += item.RefundedAmount;

                if (dayAcc is not null)
                {
                    dayAcc.RetainedDepositRevenue += retained;
                    dayAcc.RefundAmount += item.RefundedAmount;
                }
                if (courtAcc is not null)
                {
                    courtAcc.GrossRevenue += item.ItemPaidAmount;
                    courtAcc.RefundAmount += item.RefundedAmount;
                }
            }
        }

        int membershipRevenue = 0;
        foreach (var m in snapshot.Memberships)
        {
            var vnDate = DateOnly.FromDateTime(m.CreatedAt.ToOffset(VietnamOffset).DateTime);
            if (vnDate < fromDate || vnDate > toDate) continue;

            membershipRevenue += m.AmountPaid;
            if (dailyMap.TryGetValue(vnDate, out var dayAcc))
                dayAcc.MembershipRevenue += m.AmountPaid;
        }

        var netRevenue = completedBookingRevenue + retainedDepositRevenue + membershipRevenue;
        var totalOrders = orderStatusMap.Count;
        var cancelledOrders = orderStatusMap.Values.Count(allCancelled => allCancelled);

        var dailySeries = new List<DailyRevenuePointDto>(daysCount);
        for (var d = fromDate; d <= toDate; d = d.AddDays(1))
        {
            var acc = dailyMap[d];
            var dayNet = acc.BookingRevenue + acc.RetainedDepositRevenue + acc.MembershipRevenue;
            dailySeries.Add(new DailyRevenuePointDto(
                d.ToString("yyyy-MM-dd"),
                acc.BookingRevenue,
                acc.RetainedDepositRevenue,
                acc.MembershipRevenue,
                acc.RefundAmount,
                dayNet,
                acc.BookedHours));
        }

        var maxSlotsPerCourt = daysCount * operatingHoursPerDay;
        var courtBreakdown = snapshot.Courts.Select(c =>
        {
            var acc = courtMap[c.Id];
            var occ = maxSlotsPerCourt > 0
                ? Math.Round(acc.BookedHours * 100.0 / maxSlotsPerCourt, 1)
                : 0;
            var courtNet = Math.Max(0, acc.GrossRevenue - acc.RefundAmount);
            return new CourtRevenueBreakdownDto(
                c.Id, c.Name, acc.BookedHours, occ, acc.GrossRevenue, acc.RefundAmount, courtNet);
        }).ToList();

        return new OwnerRevenueReportDto(
            fromDate.ToString("yyyy-MM-dd"),
            toDate.ToString("yyyy-MM-dd"),
            completedBookingRevenue,
            retainedDepositRevenue,
            membershipRevenue,
            grossBookingRevenue,
            totalRefundAmount,
            netRevenue,
            totalOrders,
            completedItems,
            cancelledItems,
            noShowItems,
            cancelledOrders,
            totalBookedHours,
            dailySeries,
            courtBreakdown);
    }

    private sealed class DailyAccumulator
    {
        public int BookingRevenue;
        public int RetainedDepositRevenue;
        public int MembershipRevenue;
        public int RefundAmount;
        public int BookedHours;
    }

    private sealed class CourtAccumulator
    {
        public int BookedHours;
        public int GrossRevenue;
        public int RefundAmount;
    }
}
