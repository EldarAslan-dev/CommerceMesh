namespace CommerceMesh.Infrastructure;

public sealed record Failure(int Status, string Detail, string? Code = null);
