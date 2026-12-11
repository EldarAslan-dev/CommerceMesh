namespace CommerceMesh.Orders.Application;

public sealed record SagaRetryRequest(string? Reason, long ExpectedVersion);
