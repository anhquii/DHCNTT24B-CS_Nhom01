namespace SportHub.Domain.Enums;

/// <summary>06 trạng thái hạng mục sân (SRS mục 4). 
/// Lưu chuỗi dạng CONFIRMED, CANCELLED_BY_USER...</summary>
public enum ItemStatus
{
    Confirmed,
    CheckedIn,
    Completed,
    CancelledByUser,
    CancelledByOwner,
    NoShowCancelled
}