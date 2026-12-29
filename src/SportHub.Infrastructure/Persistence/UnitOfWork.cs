using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;
using SportHub.Application.Abstractions;
using SportHub.Application.Exceptions;
using SportHub.Infrastructure.Persistence.Configurations;

namespace SportHub.Infrastructure.Persistence;

/// <summary>Giao dịch EF Core; đổi lỗi ràng buộc CSDL sang ngoại lệ của Application.</summary>
public class UnitOfWork : IUnitOfWork
{
    /// <summary>Tên ràng buộc là hợp đồng (file 04 mục 4).</summary>
    public const string SlotActiveIndex = "ux_booking_slot_active";
    public const string CheckInCodeIndex = "ux_order_checkin_code_active";

    private readonly SportHubDbContext _db;
    private IDbContextTransaction? _tx;

    public UnitOfWork(SportHubDbContext db) => _db = db;

    public async Task BeginTransactionAsync(CancellationToken ct = default)
        => _tx = await _db.Database.BeginTransactionAsync(ct);

    public async Task CommitAsync(CancellationToken ct = default)
    {
        try
        {
            await _db.SaveChangesAsync(ct);
            if (_tx is not null) await _tx.CommitAsync(ct);
            await EndTransactionAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg)
        {
            await RollbackAsync(ct);
            throw pg.ConstraintName switch
            {
                CheckInCodeIndex => new CheckInCodeTakenException(ex),
                SlotActiveIndex => new SlotAlreadyTakenException(ex),
                AccountConfiguration.EmailIndex or AccountConfiguration.PhoneIndex => new AccountAlreadyExistsException(),
                _ => ex,
            };
        }
    }

    public async Task RollbackAsync(CancellationToken ct = default)
    {
        if (_tx is null) return;
        await _tx.RollbackAsync(ct);
        await EndTransactionAsync();
        _db.ChangeTracker.Clear(); // lần thử sau không ghi lại dữ liệu của lần hỏng
    }

    /// <summary>Quên giao dịch đã kết thúc để gọi rollback lần nữa không ném lỗi che mất lỗi gốc.</summary>
    private async Task EndTransactionAsync()
    {
        if (_tx is not null) await _tx.DisposeAsync();
        _tx = null;
    }
}