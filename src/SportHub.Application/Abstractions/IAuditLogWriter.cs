using SportHub.Domain.Entities;

namespace SportHub.Application.Abstractions;

/// <summary>Cổng ghi nhật ký bất biến <see cref="AuditLog"/> (chỉ INSERT).</summary>
public interface IAuditLogWriter
{
    Task WriteAsync(AuditLog log, CancellationToken ct = default);
}
