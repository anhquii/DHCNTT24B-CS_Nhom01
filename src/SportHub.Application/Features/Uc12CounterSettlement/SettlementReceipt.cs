namespace SportHub.Application.Features.Uc12CounterSettlement;

/// <summary>
/// Kết quả thu tiền một sân. <c>ItemStatus</c>: CHECKED_IN khi còn giờ chơi, COMPLETED khi đã hết giờ.
/// <c>OrderRemainingAmount</c> là tiền còn thu của các sân khác trong đơn.
/// </summary>
public sealed record SettlementReceipt(
    Guid OrderId, Guid ItemId, int CollectedAmount, string ItemStatus, int OrderRemainingAmount);
