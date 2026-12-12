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
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg)
        {
            await RollbackAsync(ct);
            throw pg.ConstraintName switch
            {
                SlotActiveIndex => new SlotAlreadyTakenException(ex),
                AccountConfiguration.EmailIndex or AccountConfiguration.PhoneIndex => new AccountAlreadyExistsException(),
                _ => ex,
            };
        }
    }

    public async Task RollbackAsync(CancellationToken ct = default)
    {
        if (_tx is not null) await _tx.RollbackAsync(ct);
    }
}