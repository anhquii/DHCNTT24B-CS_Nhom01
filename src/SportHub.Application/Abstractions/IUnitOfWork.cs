namespace SportHub.Application.Abstractions;

/// <summary>Giao dịch của một use case (file 04 mục 5, bước 1 và 8).</summary>
public interface IUnitOfWork
{
    Task BeginTransactionAsync(CancellationToken ct = default);

    /// <summary>
    /// Lưu và commit. Ném <see cref="Exceptions.SlotAlreadyTakenException"/> khi trùng ô,
    /// <see cref="Exceptions.CheckInCodeTakenException"/> khi trùng mã nhận sân.
    /// </summary>
    Task CommitAsync(CancellationToken ct = default);

    /// <summary>Gọi nhiều lần vẫn an toàn.</summary>
    Task RollbackAsync(CancellationToken ct = default);
}