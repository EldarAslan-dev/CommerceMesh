namespace CommerceMesh.Orders.Application;

public sealed record TimelineEntry(Guid OrderId, int Sequence, string Type, DateTimeOffset CreatedAt, Guid CorrelationId, Guid? EventId, string? Reason);
