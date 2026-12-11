namespace CommerceMesh.Contracts;

public sealed record PaymentFailed(Guid OrderId, Guid PaymentId, string Reason);
