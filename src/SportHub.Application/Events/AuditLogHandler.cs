using System.Text.Json;
using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Domain.Events;

namespace SportHub.Application.Events;

/// <summary>
/// Bên nghe sự kiện miền ghi vào bảng bất biến <see cref="AuditLog"/> trong cùng giao dịch (Observer, file 04 mục 3).
/// </summary>
public class AuditLogHandler :
    IEventHandler<PaymentRecorded>,
    IEventHandler<ItemCancelled>,
    IEventHandler<RefundIssued>,
    IEventHandler<PricingConfigChanged>,
    IEventHandler<ItemCheckedIn>
{
    private readonly IAuditLogWriter _writer;

    public AuditLogHandler(IAuditLogWriter writer) => _writer = writer;

    public Task HandleAsync(PaymentRecorded e, CancellationToken ct = default)
        => _writer.WriteAsync(new AuditLog(
            e.ActorUserId,
            actionType: $"PAYMENT_{e.TxType.ToString().ToUpperInvariant()}",
            entityName: e.EntityName,
            entityId: e.EntityId,
            oldValueJson: null,
            newValueJson: JsonSerializer.Serialize(new { e.TxType, e.Amount, e.QrReference }),
            createdAt: e.OccurredAt), ct);

    public Task HandleAsync(ItemCancelled e, CancellationToken ct = default)
        => _writer.WriteAsync(new AuditLog(
            e.ActorUserId,
            actionType: $"ITEM_CANCELLED_{e.Reason.ToString().ToUpperInvariant()}",
            entityName: "booking_court_item",
            entityId: e.ItemId.ToString(),
            oldValueJson: null,
            newValueJson: JsonSerializer.Serialize(new { e.OrderId, e.ItemId, e.Reason, e.RefundedAmount }),
            createdAt: e.OccurredAt), ct);

    public Task HandleAsync(RefundIssued e, CancellationToken ct = default)
        => _writer.WriteAsync(new AuditLog(
            e.ActorUserId,
            actionType: "DEPOSIT_REFUND",
            entityName: "booking_court_item",
            entityId: e.ItemId.ToString(),
            oldValueJson: null,
            newValueJson: JsonSerializer.Serialize(new { e.OrderId, e.ItemId, e.Amount }),
            createdAt: e.OccurredAt), ct);

    public Task HandleAsync(PricingConfigChanged e, CancellationToken ct = default)
        => _writer.WriteAsync(new AuditLog(
            e.ActorUserId,
            actionType: "PRICING_CONFIG_CHANGED",
            entityName: "system_pricing_config",
            entityId: "1",
            oldValueJson: e.OldValueJson,
            newValueJson: e.NewValueJson,
            createdAt: e.OccurredAt), ct);

    public Task HandleAsync(ItemCheckedIn e, CancellationToken ct = default)
        => _writer.WriteAsync(new AuditLog(
            e.ActorUserId,
            actionType: "ITEM_CHECKED_IN",
            entityName: "booking_court_item",
            entityId: e.ItemId.ToString(),
            oldValueJson: null,
            newValueJson: JsonSerializer.Serialize(new { e.OrderId, e.ItemId }),
            createdAt: e.OccurredAt), ct);
}
