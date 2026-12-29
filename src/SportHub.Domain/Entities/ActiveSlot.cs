namespace SportHub.Domain.Entities;

/// <summary>Ô giờ đang có người giữ trong ngày chơi; <c>UserId</c> rỗng với khách vãng lai.</summary>
public sealed record ActiveSlot(int CourtId, int SlotHour, Guid? UserId);
