namespace CommerceMesh.Infrastructure;

internal static class PrivateClients
{
    public static void AddCatalogClient(this WebApplicationBuilder builder)
    {
        var address = ServiceAddress(builder.Configuration, "Catalog");
        builder.Configuration.Secret("Internal:CatalogKey");
        var key = builder.Configuration.Required("Internal:CatalogKey");
        builder.Services.AddHttpClient("Catalog", client =>
        {
            client.BaseAddress = address;
            client.Timeout = TimeSpan.FromSeconds(3);
            client.MaxResponseContentBufferSize = 128 * 1024;
            client.DefaultRequestHeaders.Add(Platform.ServiceHeader, key);
        }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
    }

    public static Uri ServiceAddress(IConfiguration config, string service)
    {
        var key = $"Services:{service}";
        if (Uri.TryCreate(config.Required(key), UriKind.Absolute, out var address) &&
            address.Scheme is "http" or "https" && string.IsNullOrEmpty(address.UserInfo) &&
            address.AbsolutePath == "/" && string.IsNullOrEmpty(address.Query) && string.IsNullOrEmpty(address.Fragment))
            return address;
        throw new InvalidOperationException($"Invalid service origin in {key}.");
    }
}
