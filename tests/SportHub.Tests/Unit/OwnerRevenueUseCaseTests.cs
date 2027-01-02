using Moq;
using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc15OwnerRevenue;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

/// <summary>Kiểm đơn vị UC-15: tính chuẩn 03 nguồn doanh thu, tỷ lệ lấp đầy sân và kiểm tra khoảng ngày.</summary>
public class OwnerRevenueUseCaseTests
{
    private static readonly DateTimeOffset FixedNowUtc = new(2026, 12, 15, 7, 0, 0, TimeSpan.Zero); // 14:00 VN

    [Fact]
    public async Task GetReportAsync_FromAfterTo_ThrowsInvalidInput()
    {
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(FixedNowUtc);

        var sut = new OwnerRevenueUseCase(Mock.Of<IOwnerRevenueReadRepository>(), clock.Object);
        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            sut.GetReportAsync(new DateOnly(2026, 12, 20), new DateOnly(2026, 12, 15)));

        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public void BuildReport_AggregatesThreeRevenueSourcesDailySeriesAndCourtBreakdown()
    {
        var from = new DateOnly(2026, 12, 14);
        var to = new DateOnly(2026, 12, 15);
        var order1 = Guid.NewGuid();
        var order2 = Guid.NewGuid();
        var order3 = Guid.NewGuid();

        var snapshot = new RevenueSnapshot(
            Courts:
            [
                new RevenueCourtInfo(1, "Sân 1"),
                new RevenueCourtInfo(2, "Sân 2"),
            ],
            OperatingHoursPerDay: 14,
            Items:
            [
                // Nguồn 1: Ca hoàn tất 2 giờ = 160k
                new RevenueItemRow(order1, from, 1, ItemStatus.Completed, 160_000, 0, 2),
                // Nguồn 2a: Khách hủy có hoàn 50% (cọc 60k, hoàn 30k -> giữ lại 30k)
                new RevenueItemRow(order2, from, 1, ItemStatus.CancelledByUser, 60_000, 30_000, 2),
                // Nguồn 2b: Quá hạn nhận sân (cọc 50k, hoàn 0 -> giữ lại 50k)
                new RevenueItemRow(order3, to, 2, ItemStatus.NoShowCancelled, 50_000, 0, 1),
            ],
            Memberships:
            [
                // Nguồn 3: Mua Gói Pro ngày 15/12 giờ VN (2026-12-15 03:00 UTC = 10:00 VN)
                new RevenueMembershipRow(199_000, new DateTimeOffset(2026, 12, 15, 3, 0, 0, TimeSpan.Zero)),
            ]);

        var report = OwnerRevenueUseCase.BuildReport(from, to, snapshot);

        Assert.Equal("2026-12-14", report.FromDate);
        Assert.Equal("2026-12-15", report.ToDate);
        Assert.Equal(160_000, report.CompletedBookingRevenue);
        Assert.Equal(80_000, report.RetainedDepositRevenue);
        Assert.Equal(199_000, report.MembershipRevenue);
        Assert.Equal(270_000, report.GrossBookingRevenue);
        Assert.Equal(30_000, report.TotalRefundAmount);
        Assert.Equal(439_000, report.NetRevenue);
        Assert.Equal(3, report.TotalOrders);
        Assert.Equal(1, report.CompletedItems);
        Assert.Equal(1, report.CancelledItems);
        Assert.Equal(1, report.NoShowItems);
        Assert.Equal(2, report.CancelledOrders);
        Assert.Equal(2, report.TotalBookedHours);

        // Kiểm tra chuỗi 2 ngày
        Assert.Equal(2, report.DailySeries.Count);
        Assert.Equal(190_000, report.DailySeries[0].NetRevenue); // 160k + 30k
        Assert.Equal(249_000, report.DailySeries[1].NetRevenue); // 50k + 199k

        // Kiểm tra hiệu suất sân (2 ngày * 14 giờ = 28 ô tối đa)
        Assert.Equal(2, report.CourtBreakdown.Count);
        var court1 = report.CourtBreakdown[0];
        Assert.Equal(2, court1.BookedHours);
        Assert.Equal(Math.Round(2 * 100.0 / 28, 1), court1.OccupancyPercent);
        Assert.Equal(220_000, court1.GrossRevenue);
        Assert.Equal(30_000, court1.RefundAmount);
        Assert.Equal(190_000, court1.NetRevenue);
    }

    [Fact]
    public async Task GetReportAsync_RangeExceeds366Days_ThrowsInvalidInput()
    {
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(FixedNowUtc);

        var sut = new OwnerRevenueUseCase(Mock.Of<IOwnerRevenueReadRepository>(), clock.Object);
        var ex = await Assert.ThrowsAsync<DomainException>(() =>
            sut.GetReportAsync(new DateOnly(2025, 1, 1), new DateOnly(2026, 1, 3)));

        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public async Task GetReportAsync_NullDates_DefaultsToLast7DaysInVietnamTime()
    {
        // 2026-12-15 17:30 UTC = 2026-12-16 00:30 VN -> hôm nay giờ VN là 16/12, 7 ngày là 10/12..16/12
        var clock = new Mock<IClock>();
        clock.Setup(c => c.Now).Returns(new DateTimeOffset(2026, 12, 15, 17, 30, 0, TimeSpan.Zero));

        DateOnly capturedFrom = default;
        DateOnly capturedTo = default;
        var repo = new Mock<IOwnerRevenueReadRepository>();
        repo.Setup(r => r.GetSnapshotAsync(
                It.IsAny<DateOnly>(), It.IsAny<DateOnly>(),
                It.IsAny<DateTimeOffset>(), It.IsAny<DateTimeOffset>(),
                It.IsAny<CancellationToken>()))
            .Callback<DateOnly, DateOnly, DateTimeOffset, DateTimeOffset, CancellationToken>((f, t, _, _, _) =>
            {
                capturedFrom = f;
                capturedTo = t;
            })
            .ReturnsAsync(new RevenueSnapshot([], 14, [], []));

        var sut = new OwnerRevenueUseCase(repo.Object, clock.Object);
        var report = await sut.GetReportAsync(null, null);

        Assert.Equal(new DateOnly(2026, 12, 10), capturedFrom);
        Assert.Equal(new DateOnly(2026, 12, 16), capturedTo);
        Assert.Equal(7, report.DailySeries.Count);
    }

    [Fact]
    public void BuildReport_EmptySnapshot_ReturnsZerosAndFullDailySeries()
    {
        var from = new DateOnly(2026, 12, 14);
        var to = new DateOnly(2026, 12, 16);
        var snapshot = new RevenueSnapshot(
            Courts: [new RevenueCourtInfo(1, "Sân 1")],
            OperatingHoursPerDay: 14,
            Items: [],
            Memberships: []);

        var report = OwnerRevenueUseCase.BuildReport(from, to, snapshot);

        Assert.Equal(0, report.NetRevenue);
        Assert.Equal(0, report.TotalOrders);
        Assert.Equal(0, report.TotalBookedHours);
        Assert.Equal(3, report.DailySeries.Count);
        Assert.Equal(0, report.CourtBreakdown[0].OccupancyPercent);
    }

    [Fact]
    public void BuildReport_ConfirmedAndCheckedInItems_CountHoursButExcludeFromRevenue()
    {
        var date = new DateOnly(2026, 12, 15);
        var snapshot = new RevenueSnapshot(
            Courts: [new RevenueCourtInfo(1, "Sân 1")],
            OperatingHoursPerDay: 14,
            Items:
            [
                new RevenueItemRow(Guid.NewGuid(), date, 1, ItemStatus.Confirmed, 24_000, 0, 1),
                new RevenueItemRow(Guid.NewGuid(), date, 1, ItemStatus.CheckedIn, 120_000, 0, 2),
                new RevenueItemRow(Guid.NewGuid(), date, 1, ItemStatus.CancelledByOwner, 80_000, 80_000, 1),
            ],
            Memberships: []);

        var report = OwnerRevenueUseCase.BuildReport(date, date, snapshot);

        Assert.Equal(0, report.CompletedBookingRevenue);
        Assert.Equal(0, report.RetainedDepositRevenue);
        Assert.Equal(0, report.NetRevenue);
        Assert.Equal(80_000, report.TotalRefundAmount);
        Assert.Equal(3, report.TotalBookedHours);
        Assert.Equal(1, report.CancelledItems);
    }

    [Fact]
    public void BuildReport_MembershipAtVietnamMidnight_AttributesToVietnamDate()
    {
        var from = new DateOnly(2026, 12, 14);
        var to = new DateOnly(2026, 12, 15);
        // 2026-12-14 17:00 UTC == 2026-12-15 00:00 VN
        var snapshot = new RevenueSnapshot(
            Courts: [new RevenueCourtInfo(1, "Sân 1")],
            OperatingHoursPerDay: 14,
            Items: [],
            Memberships:
            [
                new RevenueMembershipRow(199_000, new DateTimeOffset(2026, 12, 14, 17, 0, 0, TimeSpan.Zero)),
            ]);

        var report = OwnerRevenueUseCase.BuildReport(from, to, snapshot);

        Assert.Equal(199_000, report.MembershipRevenue);
        Assert.Equal(0, report.DailySeries[0].MembershipRevenue);
        Assert.Equal(199_000, report.DailySeries[1].MembershipRevenue);
    }
}
