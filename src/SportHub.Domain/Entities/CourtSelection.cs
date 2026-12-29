namespace SportHub.Domain.Entities;

/// <summary>Các ô giờ khách chọn trên một sân; <c>SlotHours</c> là giờ bắt đầu ô theo giờ Việt Nam.</summary>
public sealed record CourtSelection(int CourtId, IReadOnlyCollection<int> SlotHours);
