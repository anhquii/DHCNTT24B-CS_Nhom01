using SportHub.Application.Abstractions;
using SportHub.Application.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Policies.Refund;

namespace SportHub.Application.Features.Uc07MyBookings;

/// <summary>Use case UC-07: Xem danh sách (phân trang) và chi tiết đơn đặt sân của khách hàng (FR-006, BR-012).</summary>
public class MyBookingsUseCase
{
    private readonly IMyBookingsReadRepository _repo;
    private readonly IClock _clock;

    public MyBookingsUseCase(IMyBookingsReadRepository repo, IClock clock)
    {
        _repo = repo;
        _clock = clock;
    }

    public async Task<PagedResult<MyBookingSummaryDto>> ListMyBookingsAsync(
        Guid userId, int page = 1, int pageSize = PagedResult<MyBookingSummaryDto>.DefaultPageSize,
        CancellationToken ct = default)
    {
        if (page < 1 || pageSize < 1 || pageSize > PagedResult<MyBookingSummaryDto>.MaxPageSize)
            throw new DomainException(
                ErrorCodes.InvalidInput,
                $"Tham số phân trang không hợp lệ (page >= 1, 1 <= pageSize <= {PagedResult<MyBookingSummaryDto>.MaxPageSize}).");

        var paged = await _repo.ListByUserAsync(userId, page, pageSize, ct);
        var courtNames = await _repo.GetCourtNamesAsync(ct);
        var now = _clock.Now;
        var refundPolicy = RefundPolicyFactory.For(CancelReason.Customer);

        var items = paged.Items
            .Select(order => ToSummaryDto(order, courtNames, refundPolicy, now))
            .ToList();

        return new PagedResult<MyBookingSummaryDto>(items, paged.Page, paged.PageSize, paged.TotalCount);
    }

    public async Task<MyBookingDetailDto> GetMyBookingDetailAsync(
        Guid userId, Guid orderId, CancellationToken ct = default)
    {
        var order = await _repo.FindOrderWithDetailsAsync(orderId, ct)
            ?? throw new DomainException(ErrorCodes.CheckInCodeNotFound);

        if (order.UserId != userId)
            throw new DomainException(ErrorCodes.Forbidden);

        var courtNames = await _repo.GetCourtNamesAsync(ct);
        var transactions = await _repo.ListTransactionsByOrderAsync(orderId, ct);
        var now = _clock.Now;
        var refundPolicy = RefundPolicyFactory.For(CancelReason.Customer);

        var itemDtos = order.Items
            .OrderBy(i => i.StartTime)
            .ThenBy(i => i.CourtId)
            .Select(i => ToItemDto(i, courtNames, refundPolicy, now))
            .ToList();

        var txDtos = transactions
            .OrderBy(t => t.CreatedAt)
            .Select(t => new BookingTransactionDto(
                t.Id,
                ToUpperSnake(t.TxType),
                t.Amount,
                t.BookingCourtItemId,
                t.QrReference,
                t.CreatedAt))
            .ToList();

        return new MyBookingDetailDto(
            order.Id,
            order.PlayDate,
            order.AppliedTier == MembershipTier.Pro ? "PRO" : "FREE",
            ToUpperSnake(order.DerivedStatus),
            order.CheckInCode,
            order.IsCodeActive,
            order.QrPayload,
            order.TotalAmount,
            order.PaidAmount,
            order.RefundedAmount,
            order.ActiveRemainingAmount,
            order.IsFullyPaid,
            order.CreatedAt,
            itemDtos,
            txDtos);
    }

    private static MyBookingSummaryDto ToSummaryDto(
        BookingOrder order,
        IReadOnlyDictionary<int, string> courtNames,
        IRefundPolicy refundPolicy,
        DateTimeOffset now)
    {
        var itemDtos = order.Items
            .OrderBy(i => i.StartTime)
            .ThenBy(i => i.CourtId)
            .Select(i => ToItemDto(i, courtNames, refundPolicy, now))
            .ToList();

        return new MyBookingSummaryDto(
            order.Id,
            order.PlayDate,
            order.AppliedTier == MembershipTier.Pro ? "PRO" : "FREE",
            ToUpperSnake(order.DerivedStatus),
            order.CheckInCode,
            order.IsCodeActive,
            order.QrPayload,
            order.TotalAmount,
            order.PaidAmount,
            order.RefundedAmount,
            order.ActiveRemainingAmount,
            order.IsFullyPaid,
            order.CreatedAt,
            itemDtos);
    }

    private static MyBookingItemDto ToItemDto(
        BookingCourtItem item,
        IReadOnlyDictionary<int, string> courtNames,
        IRefundPolicy refundPolicy,
        DateTimeOffset now)
    {
        var canCancel = item.ItemStatus == ItemStatus.Confirmed && now < item.StartTime.AddMinutes(-15);
        var estRefund = canCancel ? refundPolicy.CalculateRefund(item, now) : 0;

        return new MyBookingItemDto(
            item.Id,
            item.CourtId,
            courtNames.TryGetValue(item.CourtId, out var name) ? name : $"Sân {item.CourtId}",
            item.StartTime,
            item.EndTime,
            ToUpperSnake(item.ItemStatus),
            item.Subtotal,
            item.ItemPaidAmount,
            item.RefundedAmount,
            item.Remaining,
            item.CheckedInAt,
            item.CancelledAt,
            canCancel,
            estRefund,
            item.Slots.OrderBy(s => s.SlotHour)
                .Select(s => new BookingSlotDto(s.SlotHour, s.AppliedUnitPrice, s.IsActiveSlot))
                .ToList());
    }

    internal static string ToUpperSnake<TEnum>(TEnum value) where TEnum : struct, Enum
    {
        var name = value.ToString();
        var sb = new System.Text.StringBuilder(name.Length + 4);
        for (var i = 0; i < name.Length; i++)
        {
            if (i > 0 && char.IsUpper(name[i])) sb.Append('_');
            sb.Append(char.ToUpperInvariant(name[i]));
        }
        return sb.ToString();
    }
}
