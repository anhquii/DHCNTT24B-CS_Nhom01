using SportHub.Application.Abstractions;

namespace SportHub.Tests.Integration;

/// <summary>Đồng hồ chỉnh tay để kiểm các mốc giờ.</summary>
public sealed class TestClock : IClock
{
    public DateTimeOffset Now { get; set; }
}
