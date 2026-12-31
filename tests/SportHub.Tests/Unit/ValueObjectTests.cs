using SportHub.Domain.Errors;
using SportHub.Domain.ValueObjects;

namespace SportHub.Tests.Unit;

public class ValueObjectTests
{
    [Theory]
    [InlineData("0912345678", "0912345678")]
    [InlineData("+84912345678", "0912345678")]
    [InlineData(" 0912.345.678 ", "0912345678")]
    [InlineData("0912-345-678", "0912345678")]
    [InlineData("01234567890", "01234567890")]
    [InlineData("+841234567890", "01234567890")]
    public void PhoneNumberCreate_ValidInput_Normalizes(string input, string expected)
    {
        Assert.Equal(expected, PhoneNumber.Create(input).Value);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("091234567")]    // 9 chữ số
    [InlineData("012345678901")] // 12 chữ số
    [InlineData("1912345678")]   // không bắt đầu bằng 0
    [InlineData("09123456ab")]
    public void PhoneNumberCreate_InvalidInput_ThrowsInvalidInput(string? input)
    {
        var ex = Assert.Throws<DomainException>(() => PhoneNumber.Create(input));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public void PhoneNumber_SameValue_AreEqual()
    {
        Assert.Equal(PhoneNumber.Create("+84912345678"), PhoneNumber.Create("0912345678"));
    }

    [Theory]
    [InlineData("An.Nguyen@Gmail.COM", "an.nguyen@gmail.com")]
    [InlineData("  khach@sporthub.vn ", "khach@sporthub.vn")]
    public void EmailAddressCreate_ValidInput_TrimsAndLowercases(string input, string expected)
    {
        Assert.Equal(expected, EmailAddress.Create(input).Value);
    }

    [Theory]
    [InlineData("khach")]
    [InlineData("@sporthub.vn")]
    [InlineData("khach@sporthub")]
    [InlineData("a@b@sporthub.vn")]
    [InlineData("khach @sporthub.vn")]
    public void EmailAddressCreate_InvalidInput_ThrowsInvalidInput(string input)
    {
        var ex = Assert.Throws<DomainException>(() => EmailAddress.Create(input));
        Assert.Equal(ErrorCodes.InvalidInput, ex.Code);
    }

    [Fact]
    public void EmailAddressCreate_LongerThan254_ThrowsInvalidInput()
    {
        var input = new string('a', 250) + "@x.vn";
        Assert.Throws<DomainException>(() => EmailAddress.Create(input));
    }
}
