namespace CommerceMesh.Inventory.Application;

public sealed record InventoryResult<T>(
    T? Value,
    int Status,
    string? Code = null,
    string? Detail = null,
    long? CurrentVersion = null)
{
    public static InventoryResult<T> Success(T value) => new(value, StatusCodes.Status200OK);

    public static InventoryResult<T> Failure(int status, string code, string detail, long? currentVersion = null) =>
        new(default, status, code, detail, currentVersion);
}
