using SportHub.Domain.Entities;

namespace SportHub.Tests.Unit;

public class RefreshTokenTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 8, 0, 0, TimeSpan.Zero);
    private static readonly TimeSpan SevenDays = TimeSpan.FromDays(7);

    [Fact]
    public void Issue_NewToken_IsActiveUntilExpiry()
    {
        var token = RefreshToken.Issue(Guid.NewGuid(), new string('a', 64), Now, SevenDays);

        Assert.True(token.IsActive(Now));
        Assert.True(token.IsActive(Now + SevenDays - TimeSpan.FromSeconds(1)));
        Assert.False(token.IsActive(Now + SevenDays));
    }

    [Fact]
    public void Revoke_ActiveToken_BecomesInactiveAndPointsToReplacement()
    {
        var token = RefreshToken.Issue(Guid.NewGuid(), new string('a', 64), Now, SevenDays);
        var replacement = Guid.NewGuid();

        token.Revoke(Now.AddMinutes(1), replacement);

        Assert.False(token.IsActive(Now.AddMinutes(2)));
        Assert.Equal(replacement, token.ReplacedByTokenId);
    }

    [Fact]
    public void Revoke_CalledTwice_KeepsFirstRevocation()
    {
        var token = RefreshToken.Issue(Guid.NewGuid(), new string('a', 64), Now, SevenDays);
        var first = Guid.NewGuid();

        token.Revoke(Now.AddMinutes(1), first);
        token.Revoke(Now.AddMinutes(5), Guid.NewGuid());

        Assert.Equal(Now.AddMinutes(1), token.RevokedAt);
        Assert.Equal(first, token.ReplacedByTokenId);
    }
}
