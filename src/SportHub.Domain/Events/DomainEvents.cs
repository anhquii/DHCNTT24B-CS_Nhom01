using SportHub.Domain.Enums;

namespace SportHub.Domain.Events;

/// <summary>Sự kiện miền dùng cho mẫu Observer (file 04 mục 3).</summary>
public interface IDomainEvent
{
    DateTimeOffset OccurredAt { get; }
}

/// <summary>Phát khi ghi nhận chứng từ thanh toán (cọc, trả đủ, mua Pro, thu tại quầy).</summary>
public sealed record PaymentRecorded(
    Guid? ActorUserId,
    string EntityName,
    string EntityId,
    TransactionType TxType,
    int Amount,
    string? QrReference,
    DateTimeOffset OccurredAt) : IDomainEvent;

/// <summary>Phát khi một hạng mục sân bị hủy (Khách, Chủ sân hoặc Quá hạn).</summary>
public sealed record ItemCancelled(
    Guid? ActorUserId,
    Guid OrderId,
    Guid ItemId,
    CancelReason Reason,
    int RefundedAmount,
    DateTimeOffset OccurredAt) : IDomainEvent;

/// <summary>Phát khi hạch toán khoản hoàn tiền (<c>DEPOSIT_REFUND</c>).</summary>
public sealed record RefundIssued(
    Guid? ActorUserId,
    Guid OrderId,
    Guid ItemId,
    int Amount,
    DateTimeOffset OccurredAt) : IDomainEvent;

/// <summary>Phát khi Chủ sân thay đổi cấu hình giá (UC-14).</summary>
public sealed record PricingConfigChanged(
    Guid? ActorUserId,
    string OldValueJson,
    string NewValueJson,
    DateTimeOffset OccurredAt) : IDomainEvent;

/// <summary>Phát khi Chủ sân Check-in nhận một hạng mục sân (UC-11).</summary>
public sealed record ItemCheckedIn(
    Guid? ActorUserId,
    Guid OrderId,
    Guid ItemId,
    DateTimeOffset OccurredAt) : IDomainEvent;
