using SportHub.Domain.Entities;
using SportHub.Domain.Enums;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

public class UserTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 8, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Constructor_GivenAccountId_UsesSameIdAndTrimsName()
    {
        var accountId = Guid.NewGuid();

        var user = new User(accountId, "  Nguyễn Văn An ", Now);

        Assert.Equal(accountId, user.Id);
        Assert.Equal("Nguyễn Văn An", user.FullName);
    }

    [Theory]
    [InlineData("")]
    [InlineData("A")]
    public void Constructor_NameTooShort_ThrowsInvalidInput(string name)
    {
        var ex = Assert.Throws<DomainException>(() => new User(Guid.NewGuid(), name, Now));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public void TierOn_NoProExpiry_ReturnsFree()
    {
        var user = new User(Guid.NewGuid(), "Nguyễn Văn An", Now);

        Assert.Equal(MembershipTier.Free, user.TierOn(new DateOnly(2026, 12, 11), TimeZoneInfo.Utc));
    }
}
