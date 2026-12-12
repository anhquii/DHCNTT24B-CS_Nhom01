using SportHub.Domain.Enums;
using SportHub.Infrastructure.Persistence.Conventions;

namespace SportHub.Tests.Unit;

public class UpperSnakeEnumConverterTests
{
    [Theory]
    [InlineData(ItemStatus.CancelledByUser, "CANCELLED_BY_USER")]
    [InlineData(ItemStatus.NoShowCancelled, "NO_SHOW_CANCELLED")]
    [InlineData(ItemStatus.CheckedIn, "CHECKED_IN")]
    public void Convert_ItemStatus_RoundTripsAsUpperSnake(ItemStatus value, string expected)
    {
        var converter = new UpperSnakeEnumConverter<ItemStatus>();

        var stored = (string)converter.ConvertToProvider(value)!;
        var restored = (ItemStatus)converter.ConvertFromProvider(stored)!;

        Assert.Equal(expected, stored);
        Assert.Equal(value, restored);
    }
}
