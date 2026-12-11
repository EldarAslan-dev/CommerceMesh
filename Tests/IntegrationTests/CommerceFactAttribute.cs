using Xunit;

namespace CommerceMesh.Tests.IntegrationTests;

public sealed class CommerceFactAttribute : FactAttribute
{
    public CommerceFactAttribute()
    {
        if (Environment.GetEnvironmentVariable("COMMERCEMESH_INTEGRATION") != "1")
            Skip = "Set COMMERCEMESH_INTEGRATION=1 to run the PostgreSQL and RabbitMQ acceptance tests.";
    }
}
