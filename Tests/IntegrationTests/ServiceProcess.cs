using System.Collections.Concurrent;
using System.Diagnostics;

namespace CommerceMesh.Tests.IntegrationTests;

internal sealed class ServiceProcess(string name, string dll, Dictionary<string, string> environment) : IDisposable
{
    private readonly ConcurrentQueue<string> recent = new();
    private Process? process;

    public string Diagnostics => string.Join(Environment.NewLine, recent);

    public ServiceProcess CreateReplica(string address) => new(name + "-replica", dll,
        new Dictionary<string, string>(environment) { ["ASPNETCORE_URLS"] = address });

    public void Start()
    {
        if (process is not null)
            throw new InvalidOperationException($"{name} is already started.");
        process = Launch([]);
    }

    public async Task CommandAsync(params string[] arguments)
    {
        using var command = Launch(arguments);
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        try
        {
            await command.WaitForExitAsync(timeout.Token);
            if (command.ExitCode != 0)
                throw new InvalidOperationException($"{name} setup exited with {command.ExitCode}.{Environment.NewLine}{Diagnostics}");
        }
        finally
        {
            if (!command.HasExited)
                command.Kill(entireProcessTree: true);
        }
    }

    public void Stop()
    {
        if (process is null)
            return;
        if (!process.HasExited)
        {
            process.Kill(entireProcessTree: true);
            if (!process.WaitForExit(15_000))
                throw new InvalidOperationException($"{name} did not stop.");
        }
        process.Dispose();
        process = null;
    }

    public void Dispose() => Stop();

    private Process Launch(string[] arguments)
    {
        if (!File.Exists(dll))
            throw new FileNotFoundException($"Build the complete solution before running integration tests. Missing {name}.", dll);
        var info = new ProcessStartInfo("dotnet")
        {
            UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = Path.GetDirectoryName(dll)!,
            RedirectStandardOutput = true, RedirectStandardError = true
        };
        info.ArgumentList.Add(dll);
        foreach (var argument in arguments)
            info.ArgumentList.Add(argument);
        foreach (var pair in environment)
            info.Environment[pair.Key] = pair.Value;

        var child = new Process { StartInfo = info };
        child.OutputDataReceived += (_, args) => Remember(args.Data);
        child.ErrorDataReceived += (_, args) => Remember(args.Data);
        child.Start();
        child.BeginOutputReadLine();
        child.BeginErrorReadLine();
        return child;
    }

    private void Remember(string? line)
    {
        if (line is null)
            return;
        recent.Enqueue(line);
        while (recent.Count > 25)
            recent.TryDequeue(out _);
    }
}
