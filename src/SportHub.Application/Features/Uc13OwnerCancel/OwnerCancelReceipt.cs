namespace SportHub.Application.Features.Uc13OwnerCancel;

/// <summary>Kết quả sau khi Chủ sân hủy một hạng mục sân (FR-007, D-02).</summary>
public sealed record OwnerCancelReceipt(
    Guid OrderId,
    Guid ItemId,
    int RefundedAmount,
    int OrderRemainingAmount,
    string OrderStatus,
    bool IsCodeActive);
