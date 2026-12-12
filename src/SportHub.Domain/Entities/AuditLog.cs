namespace SportHub.Domain.Entities;

/// <summary>Nhật ký bất biến (SRS mục 5); do <c>AuditLogHandler</c> ghi khi nghe sự kiện miền.</summary>
public class AuditLog
{
    public Guid Id { get; private set; }
    public Guid? ActorUserId { get; private set; }
    public string ActionType { get; private set; } = string.Empty;
    public string EntityName { get; private set; } = string.Empty;
    public string EntityId { get; private set; } = string.Empty;
    public string? OldValueJson { get; private set; }
    public string? NewValueJson { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    private AuditLog() { }

    public AuditLog(
        Guid? actorUserId, string actionType, string entityName, string entityId,
        string? oldValueJson, string? newValueJson, DateTimeOffset createdAt)
    {
        Id = Guid.NewGuid();
        ActorUserId = actorUserId;
        ActionType = actionType;
        EntityName = entityName;
        EntityId = entityId;
        OldValueJson = oldValueJson;
        NewValueJson = newValueJson;
        CreatedAt = createdAt;
    }
}