using SportHub.Domain.Enums;

namespace SportHub.Application.Features.Uc15OwnerRevenue;

public sealed record DailyRevenuePointDto(
    string Date,
    int BookingRevenue,
    int RetainedDepositRevenue,
    int MembershipRevenue,
    int RefundAmount,
    int NetRevenue,
    int BookedHours);

public sealed record CourtRevenueBreakdownDto(
    int CourtId,
    string CourtName,
    int BookedHours,
    double OccupancyPercent,
    int GrossRevenue,
    int RefundAmount,
    int NetRevenue);

/// <summary>Báo cáo thống kê chuẩn 03 nguồn doanh thu theo FR-014 & BRQ-010.</summary>
public sealed record OwnerRevenueReportDto(
    string FromDate,
    string ToDate,
    int CompletedBookingRevenue,
    int RetainedDepositRevenue,
    int MembershipRevenue,
    int GrossBookingRevenue,
    int TotalRefundAmount,
    int NetRevenue,
    int TotalOrders,
    int CompletedItems,
    int CancelledItems,
    int NoShowItems,
    int CancelledOrders,
    int TotalBookedHours,
    IReadOnlyList<DailyRevenuePointDto> DailySeries,
    IReadOnlyList<CourtRevenueBreakdownDto> CourtBreakdown);

public sealed record RevenueCourtInfo(int Id, string Name);

public sealed record RevenueItemRow(
    Guid OrderId,
    DateOnly PlayDate,
    int CourtId,
    ItemStatus Status,
    int ItemPaidAmount,
    int RefundedAmount,
    int SlotCount);

public sealed record RevenueMembershipRow(int AmountPaid, DateTimeOffset CreatedAt);

public sealed record RevenueSnapshot(
    IReadOnlyList<RevenueCourtInfo> Courts,
    int OperatingHoursPerDay,
    IReadOnlyList<RevenueItemRow> Items,
    IReadOnlyList<RevenueMembershipRow> Memberships);
