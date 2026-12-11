using System.ComponentModel.DataAnnotations;

namespace CommerceMesh.Orders.Application;

public sealed record RegisterRequest(
    [Required, StringLength(100)] string FullName,
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(72, MinimumLength = 12)] string Password);
