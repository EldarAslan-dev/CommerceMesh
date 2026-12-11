namespace CommerceMesh.Orders.Api;

internal static class QueryValues
{
    public static bool TryEnum<T>(string? input, out T? filter) where T : struct, Enum
    {
        filter = null;
        if (input is null)
            return true;
        if (!Enum.GetNames<T>().Contains(input, StringComparer.OrdinalIgnoreCase) || !Enum.TryParse<T>(input, true, out var parsed))
            return false;
        filter = parsed;
        return true;
    }
}
