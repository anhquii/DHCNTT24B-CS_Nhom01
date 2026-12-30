using SportHub.Domain.Common;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;
using SportHub.Domain.Policies.Pricing;
using SportHub.Domain.Policies.TimePolicy;
using SportHub.Domain.ValueObjects;

namespace SportHub.Domain.Entities;

/// <summary>
/// Aggregate root của đơn đặt sân. Tổng tiền, đã thu, trạng thái đơn không lưu mà suy ra
/// từ hạng mục (BR-012).
/// </summary>
public class BookingOrder
{
    private const int MaxCourts = 6;
    private static readonly OnlineTimePolicy OnlineTime = new();
    private static readonly CounterTimePolicy CounterTime = new();

    private readonly List<BookingCourtItem> _items = new();

    public Guid Id { get; private set; }

    /// <summary>Rỗng với đơn tại quầy, kể cả khi số điện thoại khớp một tài khoản.</summary>
    public Guid? UserId { get; private set; }

    public string? WalkInName { get; private set; }
    public string? WalkInPhone { get; private set; }
    public DateOnly PlayDate { get; private set; }
    public BookingChannel BookingChannel { get; private set; }
    public MembershipTier AppliedTier { get; private set; }

    /// <summary>Mã nhận sân 6 chữ số (BR-008).</summary>
    public string CheckInCode { get; private set; } = string.Empty;

    public bool IsCodeActive { get; private set; }
    public string? QrPayload { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public IReadOnlyCollection<BookingCourtItem> Items => _items;

    /// <summary>Tổng tiền còn thu của các hạng mục còn hiệu lực (BR-012).</summary>
    public int ActiveRemainingAmount => _items.Sum(i => i.Remaining);

    /// <summary>Mọi hạng mục còn hiệu lực đã thu đủ (BR-012).</summary>
    public bool IsFullyPaid => _items.Where(i => i.IsActive).All(i => i.Remaining == 0);

    private BookingOrder() { }

    /// <summary>
    /// Kiểm luật và tính tiền một đơn online (FR-004, BR-004). Đơn chưa có tiền và mã nhận sân
    /// cho tới khi gọi <see cref="ConfirmPayment"/>. Trùng ô do CSDL giữ (BR-003), không kiểm ở đây.
    /// </summary>
    /// <param name="tier">Gói của khách tại ngày chơi (BR-005).</param>
    /// <param name="activeSlots">Mọi ô đang có người giữ trong ngày chơi, dùng cho luật xen kẽ (BR-006).</param>
    public static BookingOrder Create(Guid userId, DateOnly playDate, MembershipTier tier,
        IReadOnlyCollection<CourtSelection> selections, IReadOnlyCollection<ActiveSlot> activeSlots,
        SystemPricingConfig config, DateTimeOffset now)
    {
        var order = new BookingOrder
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            PlayDate = playDate,
            BookingChannel = BookingChannel.Online,
            AppliedTier = tier,
            CreatedAt = now,
        };
        order.AddItems(selections, activeSlots, config, OnlineTime, now);
        return order;
    }

    /// <summary>
    /// Kiểm luật và tính tiền một đơn tại quầy (FR-010): đặt được ô đang diễn ra (D-01), không xét đặt xen kẽ
    /// vì BR-006 chỉ áp cho tài khoản. Sân đã vào giờ nhận thì nhận luôn.
    /// </summary>
    /// <param name="tier">Pro khi số điện thoại khớp khách Pro còn hạn ở ngày chơi.</param>
    public static BookingOrder CreateWalkIn(string? walkInName, PhoneNumber? walkInPhone, DateOnly playDate,
        MembershipTier tier, IReadOnlyCollection<CourtSelection> selections, SystemPricingConfig config, DateTimeOffset now)
    {
        var order = new BookingOrder
        {
            Id = Guid.NewGuid(),
            WalkInName = string.IsNullOrWhiteSpace(walkInName) ? null : walkInName.Trim(),
            WalkInPhone = walkInPhone?.Value,
            PlayDate = playDate,
            BookingChannel = BookingChannel.WalkIn,
            AppliedTier = tier,
            CreatedAt = now,
        };
        order.AddItems(selections, [], config, CounterTime, now);
        foreach (var item in order._items)
            item.CheckInIfOpen(now);
        return order;
    }

    private void AddItems(IReadOnlyCollection<CourtSelection> selections, IReadOnlyCollection<ActiveSlot> activeSlots,
        SystemPricingConfig config, IBookingTimePolicy timePolicy, DateTimeOffset now)
    {
        if (selections.Count is < 1 or > MaxCourts || selections.DistinctBy(s => s.CourtId).Count() != selections.Count)
            throw new DomainException(ErrorCodes.InvalidInput, "Đơn phải có từ 01 đến 06 sân khác nhau.");

        var pricing = PricingPolicyFactory.For(AppliedTier);

        foreach (var (courtId, slotHours) in selections)
        {
            var hours = slotHours.Order().ToList();
            if (hours.Count == 0 || hours[0] < config.OpenHour || hours[^1] >= config.CloseHour)
                throw new DomainException(ErrorCodes.InvalidInput, "Khung giờ nằm ngoài giờ mở cửa.");
            if (hours.Any(h => !timePolicy.IsBookable(PlayDate, h, now)))
                throw new DomainException(ErrorCodes.SlotInPast);
            // Xét trước luật liên tiếp: Gói Thường chọn 09:00 và 11:00 phải nhận E-003 (file 01 mục 7)
            if (UserId is { } userId && AppliedTier == MembershipTier.Free && LeavesOneHourGap(userId, courtId, hours, activeSlots))
                throw new DomainException(ErrorCodes.FreeTierGap);
            if (hours.Where((h, i) => h != hours[0] + i).Any())
                throw new DomainException(ErrorCodes.SlotsNotContiguous);

            var item = new BookingCourtItem(Id, courtId,
                VietnamTime.SlotStart(PlayDate, hours[0]), VietnamTime.SlotStart(PlayDate, hours[^1]).AddHours(1));
            foreach (var hour in hours)
                item.AddSlot(PlayDate, (short)hour, pricing.UnitPrice(hour, config));
            _items.Add(item);
        }
    }

    /// <summary>Ghi nhận đã thu cọc 20% hoặc 100% và cấp mã nhận sân (FR-005, FR-006).</summary>
    public void ConfirmPayment(bool payInFull, string checkInCode, string qrPayload)
    {
        foreach (var item in _items)
            item.RecordPayment(payInFull ? item.Subtotal : item.DepositAmount);
        CheckInCode = checkInCode;
        IsCodeActive = true;
        QrPayload = qrPayload;
    }

    /// <summary>
    /// Các sân nhận được ngay lúc này (FR-011). Không có sân nào thì báo rõ lý do: không còn sân chờ nhận,
    /// tất cả còn sớm, hoặc đã quá hạn.
    /// </summary>
    public IReadOnlyList<BookingCourtItem> ItemsReadyForCheckIn(DateTimeOffset now)
    {
        var waiting = _items.Where(i => i.ItemStatus == ItemStatus.Confirmed).ToList();
        if (waiting.Count == 0) throw new DomainException(ErrorCodes.CheckInCodeNotFound);

        var ready = waiting.Where(i => i.CanCheckIn(now)).ToList();
        if (ready.Count > 0) return ready;
        throw new DomainException(waiting.All(i => i.IsTooEarlyToCheckIn(now))
            ? ErrorCodes.CheckInTooEarly
            : ErrorCodes.CheckInExpired);
    }

    /// <summary>Nhận đồng loạt mọi sân đủ điều kiện, trả về các sân vừa nhận (BR-009).</summary>
    public IReadOnlyList<BookingCourtItem> CheckIn(DateTimeOffset now)
    {
        var ready = ItemsReadyForCheckIn(now);
        foreach (var item in ready)
            item.CheckIn(now);
        return ready;
    }

    /// <summary>
    /// Thu phần còn lại của một sân khách đã nhận (FR-013); thu sau giờ chơi thì đóng ca luôn (FR-012b).
    /// Sân chưa nhận, đã hủy hoặc đã thu đủ thì từ chối.
    /// </summary>
    /// <returns>Số tiền vừa thu.</returns>
    public int SettleItem(Guid itemId, DateTimeOffset now)
    {
        var item = _items.SingleOrDefault(i => i.Id == itemId);
        if (item is not { ItemStatus: ItemStatus.CheckedIn } || item.Remaining == 0)
            throw new DomainException(ErrorCodes.InvalidInput, "Hạng mục chưa nhận sân hoặc không còn tiền phải thu.");

        var amount = item.CollectRemaining();
        item.CompleteIfDone(now);
        // Đơn đã kết thúc thì trả lại mã cho đơn khác dùng (BR-008)
        if (!_items.Any(i => i.ItemStatus is ItemStatus.Confirmed or ItemStatus.CheckedIn))
            IsCodeActive = false;
        return amount;
    }

    /// <summary>Mã nhận sân: chữ số đầu là số sân, là 0 khi đơn từ 02 sân, sau đó 05 chữ số (BR-008).</summary>
    public static string BuildCheckInCode(IReadOnlyCollection<int> courtNumbers, int suffix)
        => $"{(courtNumbers.Count == 1 ? courtNumbers.First() : 0)}{suffix:D5}";

    /// <summary>
    /// BR-006: ô đang chọn cách một ô khác của chính tài khoản đúng 01 khung còn trống.
    /// Khung giữa đã có người giữ thì không tính là bỏ trống.
    /// </summary>
    private static bool LeavesOneHourGap(Guid userId, int courtId, List<int> hours, IReadOnlyCollection<ActiveSlot> activeSlots)
    {
        var onCourt = activeSlots.Where(s => s.CourtId == courtId).ToList();
        var mine = onCourt.Where(s => s.UserId == userId).Select(s => s.SlotHour).Concat(hours).ToHashSet();
        var occupied = onCourt.Select(s => s.SlotHour).Concat(hours).ToHashSet();
        return hours.Any(h => (mine.Contains(h + 2) && !occupied.Contains(h + 1))
                           || (mine.Contains(h - 2) && !occupied.Contains(h - 1)));
    }

    /// <summary>
    /// Hủy một hạng mục và tính tiền hoàn theo chính sách được chọn (BR-010, BR-012).
    /// Chữ ký chốt 07/12 để Thành viên viết <c>IRefundPolicy</c> (UC-08); thân hàm cài sau.
    /// </summary>
    /// <param name="itemId">Hạng mục cần hủy.</param>
    /// <param name="reason">Ai hủy hoặc vì sao hủy; quyết định trạng thái đích.</param>
    /// <param name="refundPolicy">Chính sách do <c>RefundPolicyFactory.For(reason)</c> chọn.</param>
    /// <param name="now">Thời điểm hiện tại từ <c>IClock</c>, UTC.</param>
    /// <returns>Số tiền hoàn, VNĐ nguyên (0 … <c>ItemPaidAmount</c>).</returns>
    public int CancelItem(Guid itemId, CancelReason reason, Policies.Refund.IRefundPolicy refundPolicy, DateTimeOffset now)
        => throw new NotImplementedException("Cài đặt ở UC-08 (13/12).");
}