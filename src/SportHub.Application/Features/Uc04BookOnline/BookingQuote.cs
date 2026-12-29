namespace SportHub.Application.Features.Uc04BookOnline;

/// <summary>Thành tiền một sân trong đơn đang chọn.</summary>
public sealed record BookingQuoteItem(int CourtId, DateTimeOffset StartTime, DateTimeOffset EndTime, int Subtotal);

/// <summary>Tiền dự kiến của đơn đang chọn, chưa khóa sân. <c>AppliedTier</c> là FREE hoặc PRO.</summary>
public sealed record BookingQuote(
    DateOnly PlayDate, string AppliedTier, int TotalAmount, int DepositAmount, IReadOnlyList<BookingQuoteItem> Items);
