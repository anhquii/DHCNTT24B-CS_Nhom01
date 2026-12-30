using SportHub.Domain.Enums;

namespace SportHub.Domain.Policies.Refund;

/// <summary>Factory chọn <see cref="IRefundPolicy"/> theo <see cref="CancelReason"/> (nơi duy nhất có switch — file 04 mục 3).</summary>
public static class RefundPolicyFactory
{
    private static readonly IRefundPolicy CustomerPolicy = new CustomerCancelRefundPolicy();
    private static readonly IRefundPolicy OwnerPolicy = new OwnerCancelRefundPolicy();
    private static readonly IRefundPolicy NoShowPolicy = new NoShowRefundPolicy();

    public static IRefundPolicy For(CancelReason reason) => reason switch
    {
        CancelReason.Customer => CustomerPolicy,
        CancelReason.Owner => OwnerPolicy,
        CancelReason.NoShow => NoShowPolicy,
        _ => throw new ArgumentOutOfRangeException(nameof(reason), reason, "Lý do hủy không hợp lệ."),
    };
}
