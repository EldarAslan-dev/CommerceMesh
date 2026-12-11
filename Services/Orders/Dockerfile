FROM mcr.microsoft.com/dotnet/sdk:10.0.302 AS build
WORKDIR /source
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY Contracts/Contracts.csproj Contracts/packages.lock.json Contracts/

COPY Services/Orders/Orders.csproj Services/Orders/packages.lock.json Services/Orders/
RUN dotnet restore Services/Orders/Orders.csproj --locked-mode
COPY Contracts/ Contracts/
COPY Infrastructure/ Infrastructure/
COPY Services/Orders/ Services/Orders/
RUN dotnet publish Services/Orders/Orders.csproj --no-restore -c Release -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0.16
WORKDIR /app
COPY --from=build /publish .
USER $APP_UID
ENTRYPOINT ["dotnet", "Orders.dll"]
