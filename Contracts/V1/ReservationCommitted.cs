namespace CommerceMesh.Contracts;

public sealed record ReservationCommitted(Guid OrderId, Guid ReservationId);
