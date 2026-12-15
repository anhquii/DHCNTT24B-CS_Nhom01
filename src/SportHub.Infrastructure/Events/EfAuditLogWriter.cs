using SportHub.Application.Abstractions;
using SportHub.Domain.Entities;
using SportHub.Infrastructure.Persistence;

namespace SportHub.Infrastructure.Events;

/// <summary>Ghi bản ghi mới vào bảng bất biến <c>audit_log</c> (chỉ INSERT).</summary>
public class EfAuditLogWriter : IAuditLogWriter
{
    private readonly SportHubDbContext _db;

    public EfAuditLogWriter(SportHubDbContext db) => _db = db;

    public Task WriteAsync(AuditLog log, CancellationToken ct = default)
    {
        _db.AuditLogs.Add(log);
        return Task.CompletedTask;
    }
}
