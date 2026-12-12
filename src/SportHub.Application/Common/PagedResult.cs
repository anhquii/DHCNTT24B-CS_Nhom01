namespace SportHub.Application.Common;

/// <summary>Một trang kết quả (BR-015). Trang vượt quá số trang thì <c>Items</c> rỗng.</summary>
public record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount)
{
    public const int DefaultPageSize = 10;
    public const int MaxPageSize = 50;

    public int TotalPages => TotalCount == 0 ? 0 : (TotalCount + PageSize - 1) / PageSize;
}