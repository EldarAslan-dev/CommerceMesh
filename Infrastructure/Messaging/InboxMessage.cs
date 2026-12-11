namespace CommerceMesh.Infrastructure;

public sealed class InboxMessage
{
    public required string Consumer { get; init; }
    public Guid EventId { get; init; }
    public DateTimeOffset ProcessedAt { get; init; }
}
