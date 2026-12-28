# SportHub

[![CI](https://github.com/anhquii/DHCNTT24B-CS_Nhom01/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/anhquii/DHCNTT24B-CS_Nhom01/actions/workflows/ci.yml)

Hệ thống quản lý đặt sân cầu lông trực tuyến (Đề tài ĐT05, môn IN4211).

## Công nghệ sử dụng

- **Backend:** C# .NET 10, ASP.NET Core Web API, Clean Architecture, EF Core + Npgsql, PostgreSQL, ASP.NET Core Identity, JWT + Refresh Token HttpOnly Cookie.
- **Frontend:** React 19, TypeScript, Vite, React Router, Vitest, Oxlint.
- **Kiểm thử & DevOps:** xUnit, Moq, Testcontainers (PostgreSQL), Coverlet, Docker Compose, GitHub Actions CI.

## Tài khoản demo (Chủ sân)

- **Số điện thoại:** `0900000000`
- **Mật khẩu:** `Demo12345`

## Hướng dẫn chạy dự án

### 1. Chạy bằng Docker Compose (khuyến nghị)
*(Trên nhánh `main` đã tích hợp `docker-compose.yml`)*
```bash
cp .env.example .env
docker compose up --build
```
- Web: `http://localhost:3000`
- Swagger API: `http://localhost:5080/swagger`
- PostgreSQL: cổng `5434`

### 2. Chạy phát triển trên máy (Local Dev)
**Backend (API — `http://localhost:5127`, Swagger: `http://localhost:5127/swagger`):**
```bash
dotnet run --project src/SportHub.Api
```

**Frontend (Web — `http://localhost:5173`, tự proxy `/api` → `5127`):**
```bash
cd web
npm ci
npm run dev
```

## Chạy kiểm thử & độ bao phủ

```bash
# API: toàn bộ unit test (Domain + Moq UseCase) và integration test (cần Docker)
dotnet test SportHub.slnx --collect:"XPlat Code Coverage"

# Chỉ chạy unit test (không cần Docker)
dotnet test SportHub.slnx --filter "FullyQualifiedName~Unit"

# Web: lint, unit test và build
cd web
npm run lint
npm test
npm run build
```
