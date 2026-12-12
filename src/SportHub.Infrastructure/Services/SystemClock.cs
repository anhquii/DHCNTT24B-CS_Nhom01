using SportHub.Application.Abstractions;

namespace SportHub.Infrastructure.Services;

/// <summary>Đồng hồ thật, trả UTC. Test dùng FakeClock thay thế.</summary>
public class SystemClock : IClock
{
    public DateTimeOffset Now => DateTimeOffset.UtcNow;
}