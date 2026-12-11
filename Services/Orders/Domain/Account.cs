using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Orders.Domain;

public sealed class Account
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string FullName { get; init; }
    public required string Email { get; init; }
    public required string NormalizedEmail { get; init; }
    public required string PasswordHash { get; init; }
    public AccountRole Role { get; init; }
    public bool IsActive { get; init; } = true;
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset? UpdatedAt { get; init; }
}

internal sealed class AccountConfiguration : IEntityTypeConfiguration<Account>
{
    public void Configure(EntityTypeBuilder<Account> entity)
    {
        entity.ToTable("Accounts", table => table.HasCheckConstraint("CK_Accounts_Role", "\"Role\" IN ('Customer','Operator')"));
        entity.HasIndex(account => account.NormalizedEmail).IsUnique();
        entity.Property(account => account.FullName).HasMaxLength(100);
        entity.Property(account => account.Email).HasMaxLength(254);
        entity.Property(account => account.NormalizedEmail).HasMaxLength(254);
        entity.Property(account => account.PasswordHash).HasMaxLength(100);
        entity.Property(account => account.Role).HasConversion<string>().HasMaxLength(20);
    }
}
