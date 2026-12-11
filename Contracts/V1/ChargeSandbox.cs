namespace CommerceMesh.Contracts;

public sealed record ChargeSandbox(Guid OrderId, long TotalMinor, PaymentScenario Scenario);
