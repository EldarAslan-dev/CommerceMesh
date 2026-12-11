namespace CommerceMesh.Gateway;

public sealed record ServiceHealthResponse(string Service, string Status, DateTimeOffset ObservedAt);
