FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY NuGet.Config .
COPY MokshaHarvest.Domain/MokshaHarvest.Domain.csproj MokshaHarvest.Domain/
COPY MokshaHarvest.Application/MokshaHarvest.Application.csproj MokshaHarvest.Application/
COPY MokshaHarvest.Infrastructure/MokshaHarvest.Infrastructure.csproj MokshaHarvest.Infrastructure/
COPY MokshaHarvest.Api/MokshaHarvest.Api.csproj MokshaHarvest.Api/
RUN dotnet restore MokshaHarvest.Api/MokshaHarvest.Api.csproj

COPY . .
RUN dotnet publish MokshaHarvest.Api/MokshaHarvest.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
EXPOSE 5050
COPY --from=build /app/publish .
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-5050} dotnet MokshaHarvest.Api.dll"]
