namespace CommerceMesh.Catalog.Domain.Common;

public abstract class BaseEntity
{
    public Guid Id { get; protected init; }
    public DateTimeOffset CreatedAt { get; protected init; }
    public DateTimeOffset? UpdatedAt { get; protected set; }
}
