# Thời Gian Cầu Lông – Frontend Web (Standalone)

Mã nguồn giao diện Web Khách hàng (React 18 + TypeScript + Vite) đã được tách độc lập tại `d:\FN`.

## Lệnh chạy nhanh

```powershell
cd d:\FN
npm install
npm run dev
```

- Truy cập Web: `http://localhost:5173`
- Mặc định Vite tự động proxy `/api` sang Backend tại `http://localhost:5080` (cấu hình trong `vite.config.ts`, hoặc ghi đè qua biến `VITE_API_URL` trong file `.env`).

## Kiểm thử & Build Production

```powershell
cd d:\FN
npm test
npm run build
```
