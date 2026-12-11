FROM mcr.microsoft.com/dotnet/sdk:10.0.302 AS build
WORKDIR /source
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY Contracts/Contracts.csproj Contracts/packages.lock.json Contracts/

COPY Services/Inventory/Inventory.csproj Services/Inventory/packages.lock.json Services/Inventory/
RUN dotnet restore Services/Inventory/Inventory.csproj --locked-mode
COPY Contracts/ Contracts/
COPY Infrastructure/ Infrastructure/
COPY Services/Inventory/ Services/Inventory/
RUN dotnet publish Services/Inventory/Inventory.csproj --no-restore -c Release -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16
WORKDIR /app
COPY --from=build /publish .
USER $APP_UID
ENTRYPOINT ["dotnet", "Inventory.dll"]
