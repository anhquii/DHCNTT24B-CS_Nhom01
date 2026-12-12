namespace SportHub.Application.Abstractions;

/// <summary>Nguồn thời gian duy nhất; không dùng <c>DateTime.Now</c>. Trả giờ UTC.</summary>
public interface IClock
{
    DateTimeOffset Now { get; }
}