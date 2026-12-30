using System.Text.Json;
using SportHub.Application.Abstractions;
using SportHub.Application.Exceptions;
using SportHub.Application.Features.Uc04BookOnline;
using SportHub.Domain.Common;
using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.ValueObjects;

namespace SportHub.Application.Features.Uc10WalkInBooking;

/// <summary>UC-10 Đặt sân tại quầy (FR-010, D-01); lưu đơn bằng phần chung của UC-04.</summary>
public class WalkInBookingUseCase
{
    private readonly BookOnlineUseCase _bookOnline;
    private readonly IBookingRepository _bookings;
    private readonly IAccountService _accounts;
    private readonly IClock _clock;

    public WalkInBookingUseCase(BookOnlineUseCase bookOnline, IBookingRepository bookings,
        IAccountService accounts, IClock clock)
    {
        _bookOnline = bookOnline;
        _bookings = bookings;
        _accounts = accounts;
        _clock = clock;
    }

    /// <summary>Tạo đơn, thu 20% hoặc 100% và khóa ô trong một giao dịch. Đang bảo trì vẫn đặt được (BR-016).</summary>
    public async Task<WalkInReceipt> CreateAsync(string? walkInName, string? walkInPhone, DateOnly playDate,
        IReadOnlyCollection<CourtSelection> selections, bool payInFull, CancellationToken ct = default,
        Guid? actorUserId = null)
    {
        var phone = string.IsNullOrWhiteSpace(walkInPhone) ? null : PhoneNumber.Create(walkInPhone);
        var tier = await GetTierAsync(phone, playDate, ct);
        await _bookOnline.EnsureCourtsExistAsync(selections, ct);
        try
        {
            var saved = await _bookOnline.RunInTransactionAsync(async () =>
            {
                await _bookings.LockCourtsAsync(selections.Select(s => s.CourtId), ct);
                var order = BookingOrder.CreateWalkIn(walkInName, phone, playDate, tier, selections,
                    await _bookings.GetPricingConfigAsync(ct), _clock.Now);
                await _bookOnline.AddPaidOrderAsync(order, payInFull, qrReference: null, ct, actorUserId);
                return order;
            }, ct);
            return ToReceipt(saved);
        }
        catch (SlotAlreadyTakenException)
        {
            throw new DomainException(ErrorCodes.SlotJustTaken); // tại quầy trả E-002, E-005 là của thanh toán online
        }
    }

    private async Task<MembershipTier> GetTierAsync(PhoneNumber? phone, DateOnly playDate, CancellationToken ct)
    {
        if (phone is null || await _accounts.FindByPhoneAsync(phone, ct) is not { } account) return MembershipTier.Free;
        var user = await _bookings.FindUserAsync(account.Id, ct);
        return user?.TierOn(playDate, VietnamTime.Zone) ?? MembershipTier.Free;
    }

    private static WalkInReceipt ToReceipt(BookingOrder order) => new(
        order.Id, order.CheckInCode, order.QrPayload!, order.AppliedTier.ToString().ToUpperInvariant(),
        order.Items.Sum(i => i.Subtotal), order.Items.Sum(i => i.ItemPaidAmount), order.ActiveRemainingAmount,
        order.Items.Select(i => new WalkInReceiptItem(i.Id, i.CourtId, i.StartTime, i.EndTime, i.Subtotal,
            JsonNamingPolicy.SnakeCaseUpper.ConvertName(i.ItemStatus.ToString()))).ToList());
}
