namespace SportHub.Domain.Enums;

/// <summary>Lý do hủy hạng mục, dùng để chọn <c>IRefundPolicy</c> (BR-010).</summary>
public enum CancelReason
{
    Customer,
    Owner,
    NoShow
}