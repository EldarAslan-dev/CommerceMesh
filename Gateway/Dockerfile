FROM mcr.microsoft.com/dotnet/sdk:10.0.302 AS build
WORKDIR /source
COPY global.json Directory.Build.props Directory.Packages.props ./

COPY Gateway/Gateway.csproj Gateway/packages.lock.json Gateway/
RUN dotnet restore Gateway/Gateway.csproj --locked-mode
COPY Infrastructure/ Infrastructure/
COPY Gateway/ Gateway/
RUN dotnet publish Gateway/Gateway.csproj --no-restore -c Release -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16
WORKDIR /app
COPY --from=build /publish .
USER $APP_UID
ENTRYPOINT ["dotnet", "Gateway.dll"]
