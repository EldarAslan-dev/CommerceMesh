namespace CommerceMesh.Catalog.Application.DTOs;

public sealed record PageResponse<T>(IReadOnlyList<T> Items, int Page, int PageSize, long TotalCount);
