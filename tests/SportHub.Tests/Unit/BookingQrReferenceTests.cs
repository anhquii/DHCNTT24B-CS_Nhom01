using SportHub.Application.Features.Uc05QrPayment;

namespace SportHub.Tests.Unit;

/// <summary>Mã tham chiếu QR thanh toán có thời điểm tạo ở bên trong (BR-016).</summary>
public class BookingQrReferenceTests
{
    private static readonly DateTimeOffset Now = new(2027, 1, 10, 13, 0, 0, 123, TimeSpan.Zero);

    [Fact]
    public void New_ThenTryGetIssuedAt_ReturnsSameInstant()
    {
        var reference = BookingQrReference.New(Now);

        Assert.True(BookingQrReference.TryGetIssuedAt(reference, out var issuedAt));
        Assert.Equal(Now, issuedAt);
        Assert.InRange(reference.Length, 1, 64);
        Assert.NotEqual(reference, BookingQrReference.New(Now));
    }

    [Theory]
    [InlineData("")]
    [InlineData("QR-TEST")]
    [InlineData("SPORTHUB-PRO-1799586000123-ABCDEF12")]
    [InlineData("SPORTHUB-BOOK--ABCDEF12")]
    [InlineData("SPORTHUB-BOOK-9999999999999999-ABCDEF12")]
    [InlineData("SPORTHUB-BOOK-179958600012x-ABCDEF12")]
    [InlineData("SPORTHUB-BOOK-1799586000123-ABC")]
    [InlineData("SPORTHUB-BOOK-1799586000123-ABCDEF123456789")]
    public void TryGetIssuedAt_Garbage_ReturnsFalse(string value)
        => Assert.False(BookingQrReference.TryGetIssuedAt(value, out _));
}
