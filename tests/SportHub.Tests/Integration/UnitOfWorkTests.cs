using SportHub.Application.Exceptions;
using SportHub.Infrastructure.Identity;
using SportHub.Infrastructure.Persistence;

namespace SportHub.Tests.Integration;

[Collection(PostgresCollection.Name)]
public class UnitOfWorkTests
{
    private readonly PostgresFixture _fx;

    public UnitOfWorkTests(PostgresFixture fx) => _fx = fx;

    [Fact]
    public async Task RollbackAsync_AfterCommitFailed_DoesNotHideOriginalError()
    {
        // Use case nào cũng rollback trong catch; lần rollback thứ hai không được ném lỗi khác
        await using var db = _fx.CreateContext();
        var uow = new UnitOfWork(db);
        await uow.BeginTransactionAsync();
        db.Users.AddRange(NewAccount("0911000001"), NewAccount("0911000001"));

        await Assert.ThrowsAsync<AccountAlreadyExistsException>(() => uow.CommitAsync());
        await uow.RollbackAsync();

        // Dùng lại được cho lần thử sau, không còn dính dữ liệu của lần hỏng
        await uow.BeginTransactionAsync();
        await uow.CommitAsync();
    }

    private static AppUser NewAccount(string phone)
    {
        var id = Guid.NewGuid();
        var email = $"{id:N}@test.local";
        return new AppUser
        {
            Id = id, UserName = email, NormalizedUserName = email.ToUpperInvariant(),
            Email = email, NormalizedEmail = email.ToUpperInvariant(), PhoneNumber = phone,
        };
    }
}
