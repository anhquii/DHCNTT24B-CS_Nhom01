namespace SportHub.Application.Abstractions;

/// <summary>Ký và kiểm nội dung Mã QR nhận sân (BR-008, D-07). Infrastructure cài bằng HMAC-SHA256.</summary>
public interface IQrSigner
{
    /// <summary>Tạo <c>QrPayload</c> gồm mã đơn, hạn dùng và chữ ký.</summary>
    string Sign(Guid bookingOrderId, DateTimeOffset expiresAt);

    /// <summary>Đúng chữ ký và chưa quá hạn thì trả true kèm mã đơn; mọi trường hợp khác trả false.</summary>
    bool TryVerify(string payload, DateTimeOffset now, out Guid bookingOrderId);
}