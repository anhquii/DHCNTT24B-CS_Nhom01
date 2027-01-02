using System.Reflection;
using Microsoft.AspNetCore.Http;
using SportHub.Api.Errors;
using SportHub.Domain.Errors;

namespace SportHub.Tests.Unit;

public class ErrorCatalogTests
{
    public static TheoryData<string> AllDomainCodes()
    {
        var data = new TheoryData<string>();
        foreach (var f in typeof(ErrorCodes).GetFields(BindingFlags.Public | BindingFlags.Static))
            data.Add((string)f.GetValue(null)!);
        return data;
    }

    [Theory]
    [MemberData(nameof(AllDomainCodes))]
    public void Resolve_EveryDomainCode_HasTitleAndKnownStatus(string code)
    {
        var (resolved, status, title) = ErrorCatalog.Resolve(code);

        Assert.Equal(code, resolved);
        Assert.False(string.IsNullOrWhiteSpace(title));
        Assert.True(status is (>= 400 and <= 499) or 503, $"HTTP {status}"); // 503: đang bảo trì (E-019)
    }

    [Theory]
    [InlineData(ErrorCodes.InvalidCredentials, 401)]
    [InlineData(ErrorCodes.AccountAlreadyExists, 409)]
    [InlineData(ErrorCodes.AccountLockedOut, 423)]
    [InlineData(ErrorCodes.SessionExpired, 401)]
    [InlineData(ErrorCodes.InvalidInput, 400)]
    [InlineData(ErrorCodes.Forbidden, 403)]
    [InlineData(ErrorCodes.UnderMaintenance, 503)]
    [InlineData(ErrorCodes.QrOutdated, 409)]
    [InlineData(ErrorCodes.MaintenanceRequired, 422)]
    [InlineData(ErrorCodes.BookingDateOutOfRange, 422)]
    public void Resolve_KnownCodes_UseHttpStatusFromSrs(string code, int expected)
    {
        Assert.Equal(expected, ErrorCatalog.Resolve(code).Status);
    }

    [Fact]
    public void Resolve_UnknownCode_ReturnsGeneric500()
    {
        var (code, status, _) = ErrorCatalog.Resolve("E-SportHub-999");

        Assert.Equal(500, status);
        Assert.Equal(ErrorCatalog.Unexpected, code);
    }

    [Fact]
    public void ToProblem_DomainCode_AddsCodeExtensionAndInstance()
    {
        var http = new DefaultHttpContext();
        http.Request.Path = "/api/owner/check-in/123456";

        var problem = ErrorCatalog.ToProblem(ErrorCodes.CheckInCodeNotFound, http);

        Assert.Equal(404, problem.Status);
        Assert.Equal(ErrorCodes.CheckInCodeNotFound, problem.Extensions["code"]);
        Assert.Equal("/api/owner/check-in/123456", problem.Instance);
    }
}
