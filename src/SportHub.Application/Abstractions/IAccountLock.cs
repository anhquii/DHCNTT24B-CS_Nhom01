namespace SportHub.Application.Abstractions;

/// <summary>Khóa một tài khoản tới hết giao dịch để hai tab cùng đặt không lọt luật xen kẽ (BR-006).</summary>
public interface IAccountLock
{
    /// <summary>Phải gọi sau khi đã mở giao dịch, nếu không khóa nhả ngay.</summary>
    Task LockAsync(Guid userId, CancellationToken ct = default);
}
