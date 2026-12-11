using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Infrastructure;

internal static class DesignDatabase
{
    public static DbContextOptions<T> Options<T>() where T : DbContext =>
        new DbContextOptionsBuilder<T>()
            .UseNpgsql(Environment.GetEnvironmentVariable("ConnectionStrings__Database")
                ?? "Host=localhost;Database=commercemesh_design;Username=design")
            .Options;
}
