# Build từ thư mục gốc repo: docker build -f src/SportHub.Api/Dockerfile .
# Giai đoạn 1: SDK .NET 10 để restore và publish (file 04 mục 8)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Chép csproj trước để Docker giữ lớp cache restore khi chỉ sửa code
COPY src/SportHub.Domain/SportHub.Domain.csproj src/SportHub.Domain/
COPY src/SportHub.Application/SportHub.Application.csproj src/SportHub.Application/
COPY src/SportHub.Infrastructure/SportHub.Infrastructure.csproj src/SportHub.Infrastructure/
COPY src/SportHub.Api/SportHub.Api.csproj src/SportHub.Api/
RUN dotnet restore src/SportHub.Api/SportHub.Api.csproj

COPY src/ src/
RUN dotnet publish src/SportHub.Api/SportHub.Api.csproj -c Release -o /app --no-restore

# Giai đoạn 2: chỉ runtime ASP.NET 10, không có SDK
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# Image aspnet nghe cổng 8080; chạy bằng user thường "app" có sẵn trong image, không chạy root
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "SportHub.Api.dll"]
