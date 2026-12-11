using System.ComponentModel.DataAnnotations;

namespace CommerceMesh.Orders.Application;

public sealed record LoginRequest(
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(72)] string Password);
