using SportHub.Infrastructure.Security;

namespace SportHub.Tests.Unit;

/// <summary>QR nhận sân có chữ ký (BR-008, SC-06).</summary>
public class HmacQrSignerTests
{
    private const string Key = "test-only-qr-key-0123456789-abcdefghij";
    private static readonly Guid OrderId = Guid.NewGuid();
    private static readonly DateTimeOffset ExpiresAt = new(2027, 1, 10, 13, 0, 0, TimeSpan.Zero);

    private readonly HmacQrSigner _signer = new(Key);

    [Fact]
    public void TryVerify_SignedPayload_ReturnsOrderIdUntilExpiry()
    {
        var payload = _signer.Sign(OrderId, ExpiresAt);

        Assert.True(_signer.TryVerify(payload, ExpiresAt, out var id));
        Assert.Equal(OrderId, id);
        Assert.False(_signer.TryVerify(payload, ExpiresAt.AddSeconds(1), out _));
    }

    [Fact]
    public void TryVerify_AnySingleCharacterChanged_Fails()
    {
        var payload = _signer.Sign(OrderId, ExpiresAt);

        for (var i = 0; i < payload.Length; i++)
        {
            var forged = payload[..i] + (payload[i] == 'A' ? 'B' : 'A') + payload[(i + 1)..];
            Assert.False(_signer.TryVerify(forged, ExpiresAt, out _), $"Ký tự {i}");
        }
    }

    [Theory]
    [InlineData("")]
    [InlineData("a.b")]
    [InlineData("a.b.c")]
    [InlineData("..")]
    [InlineData("a.b.c.d")]
    public void TryVerify_Garbage_Fails(string payload)
        => Assert.False(_signer.TryVerify(payload, ExpiresAt, out _));

    [Fact]
    public void TryVerify_SignedWithOtherKey_Fails()
        => Assert.False(_signer.TryVerify(new HmacQrSigner(Key + "x").Sign(OrderId, ExpiresAt), ExpiresAt, out _));

    [Theory]
    [InlineData(null)]
    [InlineData("too-short")]
    public void Constructor_MissingOrShortKey_Throws(string? key)
        => Assert.Throws<InvalidOperationException>(() => new HmacQrSigner(key));
}
