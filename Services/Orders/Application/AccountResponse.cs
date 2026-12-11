namespace CommerceMesh.Orders.Application;

public sealed record AccountResponse(Guid Id, string FullName, string Email, IReadOnlyList<string> Roles);
