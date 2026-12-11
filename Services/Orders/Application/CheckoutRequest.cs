using CommerceMesh.Contracts;

namespace CommerceMesh.Orders.Application;

public sealed record CheckoutRequest(IReadOnlyList<CheckoutLine?>? Lines, PaymentScenario? SandboxPaymentScenario);
