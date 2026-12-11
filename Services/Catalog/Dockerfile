FROM mcr.microsoft.com/dotnet/sdk:10.0.302 AS build
WORKDIR /source
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY Contracts/Contracts.csproj Contracts/packages.lock.json Contracts/

COPY Services/Catalog/Catalog.csproj Services/Catalog/packages.lock.json Services/Catalog/
RUN dotnet restore Services/Catalog/Catalog.csproj --locked-mode
COPY Contracts/ Contracts/
COPY Infrastructure/ Infrastructure/
COPY Services/Catalog/ Services/Catalog/
RUN dotnet publish Services/Catalog/Catalog.csproj --no-restore -c Release -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16
WORKDIR /app
COPY --from=build /publish .
USER $APP_UID
ENTRYPOINT ["dotnet", "Catalog.dll"]
