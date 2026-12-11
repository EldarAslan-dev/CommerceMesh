namespace CommerceMesh.Contracts;

public sealed record PaymentRefunded(Guid OrderId, Guid? PaymentId, long AmountMinor);
