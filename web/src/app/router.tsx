import { createBrowserRouter, Navigate } from 'react-router-dom'
import { OwnerRevenuePage } from '../features/uc-15-thong-ke-doanh-thu/OwnerRevenuePage'
import { AppLayout } from './AppLayout'
import { PlaceholderPage } from './PlaceholderPage'
import { routes } from './routes'

/**
 * Bảng route. Mỗi người thay PlaceholderPage bằng màn trong web/src/features/<uc>/ của mình.
 * TODO(UC-01/02): chặn route cần quyền, chuyển sang Đăng nhập rồi quay lại.
 */
export const router = createBrowserRouter([
  { path: routes.login, element: <PlaceholderPage title="Đăng nhập" /> },
  { path: routes.register, element: <PlaceholderPage title="Đăng ký" /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to={routes.courtSchedule} replace /> },
      { path: routes.courtSchedule, element: <PlaceholderPage title="Lịch sân" /> },
      { path: routes.myBookings, element: <PlaceholderPage title="Lịch đặt của tôi" /> },
      { path: routes.proPlan, element: <PlaceholderPage title="Mua Gói Pro" /> },
      { path: routes.ownerSchedule, element: <PlaceholderPage title="Điều phối sân" /> },
      { path: routes.ownerSettings, element: <PlaceholderPage title="Cấu hình" /> },
      { path: routes.ownerReports, element: <OwnerRevenuePage /> },
    ],
  },
])
