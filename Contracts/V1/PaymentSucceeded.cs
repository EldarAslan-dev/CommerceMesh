namespace CommerceMesh.Contracts;

public sealed record PaymentSucceeded(Guid OrderId, Guid PaymentId, long AmountMinor);
