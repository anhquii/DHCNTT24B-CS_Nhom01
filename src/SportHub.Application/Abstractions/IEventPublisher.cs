using SportHub.Domain.Events;

namespace SportHub.Application.Abstractions;

/// <summary>Bên nghe sự kiện miền (Observer, file 04 mục 3).</summary>
public interface IEventHandler<in TEvent> where TEvent : IDomainEvent
{
    Task HandleAsync(TEvent domainEvent, CancellationToken ct = default);
}

/// <summary>Bộ phát sự kiện miền; use case gọi trước khi commit để AuditLog đi chung giao dịch.</summary>
public interface IEventPublisher
{
    Task PublishAsync<TEvent>(TEvent domainEvent, CancellationToken ct = default) where TEvent : IDomainEvent;
}
