# Thời Gian Cầu Lông – Frontend Web (Standalone)

Mã nguồn giao diện Web Khách hàng (React 18 + TypeScript + Vite).

## Lệnh chạy nhanh

Chạy các lệnh sau từ thư mục `FN`:

```powershell
npm install
npm run dev
```

- Truy cập Web: `http://localhost:5173`
- Mặc định ở chế độ phát triển, giao diện dùng dữ liệu mock cục bộ và không cần chạy Backend.
- Khi cần tích hợp Backend, đặt `VITE_STANDALONE=false` trong file `.env.local`; Vite sẽ proxy `/api` tới `http://localhost:5080` (có thể đổi bằng `VITE_API_URL`).

## Kiểm thử & Build Production

```powershell
npm test
npm run build
```
