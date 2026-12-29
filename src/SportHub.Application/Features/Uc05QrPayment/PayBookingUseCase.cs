using SportHub.Application.Abstractions;
using SportHub.Application.Features.Uc04BookOnline;
using SportHub.Domain.Entities;
using SportHub.Domain.Errors;

namespace SportHub.Application.Features.Uc05QrPayment;

/// <summary>UC-05 Thanh toán đơn đặt sân qua QR mô phỏng (FR-005, 008).</summary>
public class PayBookingUseCase
{
    private readonly BookOnlineUseCase _bookOnline;
    private readonly IClock _clock;

    public PayBookingUseCase(BookOnlineUseCase bookOnline, IClock clock)
    {
        _bookOnline = bookOnline;
        _clock = clock;
    }

    /// <summary>Kiểm đơn và sinh QR kèm số tiền; không lưu, không khóa sân (BR-007).</summary>
    public async Task<BookingQr> CreateQrAsync(Guid userId, DateOnly playDate,
        IReadOnlyCollection<CourtSelection> selections, bool payInFull, CancellationToken ct = default)
    {
        // Lấy giờ trước khi đọc giá: cấu hình đổi ở giữa thì QR bị coi là cũ, không lọt giá sai
        var reference = BookingQrReference.New(_clock.Now);
        var quote = await _bookOnline.ValidateAsync(userId, playDate, selections, ct);
        var amount = payInFull ? quote.TotalAmount : quote.DepositAmount;
        return new BookingQr(reference, amount, quote.TotalAmount, $"SPORTHUB|BOOKING|{reference}|{amount}");
    }

    /// <summary>Khách xác nhận đã trả: tạo đơn, khóa ô, lưu chứng từ. Bấm lại cùng QR thì nhận lại đơn cũ.</summary>
    public async Task<BookingReceipt> ConfirmAsync(Guid userId, string qrReference, DateOnly playDate,
        IReadOnlyCollection<CourtSelection> selections, bool payInFull, CancellationToken ct = default)
    {
        if (!BookingQrReference.TryGetIssuedAt(qrReference, out var issuedAt))
            throw new DomainException(ErrorCodes.InvalidInput, "Mã tham chiếu QR không hợp lệ.");

        var order = await _bookOnline.CreateAsync(userId, playDate, selections, payInFull, qrReference, issuedAt, ct);
        return new BookingReceipt(order.Id, order.CheckInCode, order.QrPayload!,
            order.Items.Sum(i => i.ItemPaidAmount), order.ActiveRemainingAmount, qrReference);
    }
}
