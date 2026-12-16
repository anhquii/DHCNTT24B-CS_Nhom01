using Microsoft.Extensions.DependencyInjection;
using SportHub.Application.Abstractions;
using SportHub.Domain.Events;

namespace SportHub.Infrastructure.Events;

/// <summary>Cài đặt <see cref="IEventPublisher"/> gọi toàn bộ <see cref="IEventHandler{TEvent}"/> đăng ký trong DI.</summary>
public class EventPublisher : IEventPublisher
{
    private readonly IServiceProvider _services;

    public EventPublisher(IServiceProvider services) => _services = services;

    public async Task PublishAsync<TEvent>(TEvent domainEvent, CancellationToken ct = default)
        where TEvent : IDomainEvent
    {
        var handlers = _services.GetServices<IEventHandler<TEvent>>();
        foreach (var handler in handlers)
            await handler.HandleAsync(domainEvent, ct);
    }
}
