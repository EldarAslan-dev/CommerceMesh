FROM mcr.microsoft.com/dotnet/sdk:10.0.302 AS build
WORKDIR /source
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY Contracts/Contracts.csproj Contracts/packages.lock.json Contracts/

COPY Services/PaymentSandbox/PaymentSandbox.csproj Services/PaymentSandbox/packages.lock.json Services/PaymentSandbox/
RUN dotnet restore Services/PaymentSandbox/PaymentSandbox.csproj --locked-mode
COPY Contracts/ Contracts/
COPY Infrastructure/ Infrastructure/
COPY Services/PaymentSandbox/ Services/PaymentSandbox/
RUN dotnet publish Services/PaymentSandbox/PaymentSandbox.csproj --no-restore -c Release -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16
WORKDIR /app
COPY --from=build /publish .
USER $APP_UID
ENTRYPOINT ["dotnet", "PaymentSandbox.dll"]
