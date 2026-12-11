namespace CommerceMesh.Infrastructure;

public sealed record Result<T>(T? Value, Failure? Error)
{
    public static Result<T> Ok(T value) => new(value, null);
    public static Result<T> Fail(int status, string detail, string? code = null) => new(default, new Failure(status, detail, code));
}
