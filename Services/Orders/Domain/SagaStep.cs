namespace CommerceMesh.Orders.Domain;

public enum SagaStep { AwaitingStock, AwaitingPayment, AwaitingCommit, Compensating, Confirmed, Failed }
