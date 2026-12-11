using CommerceMesh.Orders.Domain;

namespace CommerceMesh.Orders.Application;

public sealed record SagaSummary(Guid OrderId, SagaStep Step, OrderStatus Status, DateTimeOffset DeadlineAt,
    Guid? ReservationId, Guid? PaymentId, Guid? LastEventId, string? FailureCode, long Version, bool AwaitingRelease, bool AwaitingRefund);
