namespace CommerceMesh.Contracts;

public sealed record ReservationReleased(Guid OrderId, Guid? ReservationId);
