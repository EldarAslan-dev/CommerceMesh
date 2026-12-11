using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Application;
using CommerceMesh.Orders.Domain;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Orders.Persistence;

internal static class OperatorSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        if (!services.GetRequiredService<IHostEnvironment>().IsDevelopment())
            throw new InvalidOperationException("Operator seed requires Development.");
        var config = services.GetRequiredService<IConfiguration>();
        var email = config.Required("Seed:OperatorEmail");
        var password = config.Required("Seed:OperatorPassword");
        if (!AccountService.ValidPassword(password) ||
            !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email) || email.Length > 254)
            throw new InvalidOperationException("Invalid Operator seed configuration.");
        var db = services.GetRequiredService<OrdersDbContext>();
        var normal = AccountService.Normalize(email);
        var previous = await db.Accounts.SingleOrDefaultAsync(account => account.NormalizedEmail == normal);
        if (previous is not null)
        {
            if (previous.Role != AccountRole.Operator)
                throw new InvalidOperationException("Operator seed email is already in use.");
            return;
        }
        db.Accounts.Add(AccountService.Create("Demo Operator", email, password, AccountRole.Operator, DateTimeOffset.UtcNow));
        await db.SaveChangesAsync();
    }
}
