namespace CommerceMesh.Contracts;

public sealed record ReservationCommitRejected(Guid OrderId, string Reason);
