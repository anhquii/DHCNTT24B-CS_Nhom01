namespace SportHub.Application.Features.Uc05QrPayment;

/// <summary>QR thanh toán mô phỏng; <c>QrContent</c> là nội dung để web vẽ mã QR.</summary>
public sealed record BookingQr(string QrReference, int Amount, int TotalAmount, string QrContent);

/// <summary>Kết quả sau khi trả tiền: mã 6 số và QR nhận sân (FR-006).</summary>
public sealed record BookingReceipt(
    Guid OrderId, string CheckInCode, string QrPayload, int PaidAmount, int RemainingAmount, string QrReference);
