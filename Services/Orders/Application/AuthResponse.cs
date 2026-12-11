namespace CommerceMesh.Orders.Application;

public sealed record AuthResponse(string AccessToken, DateTimeOffset ExpiresAt, AccountResponse User);
