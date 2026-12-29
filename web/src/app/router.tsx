import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RequireAuth, RequireLoggedIn, RequireOwner } from '../auth/RequireAuth';
import { SchedulePage } from '../features/uc-03-lich-san/SchedulePage';
import { BookingDetailPage } from '../features/uc-07-08-lich-dat/BookingDetailPage';
import { MyBookingsPage } from '../features/uc-07-08-lich-dat/MyBookingsPage';
import { AccountPage } from './AccountPage';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { PlaceholderPage } from './PlaceholderPage';
import { SupportPage } from './SupportPage';
import { routes } from './routes';

/**
 * Bảng route khung chung. Mỗi nhánh feature/uc-* thay PlaceholderPage bằng màn UC tương ứng.
 */
export const router = createBrowserRouter([
  { path: routes.login, element: <PlaceholderPage title="Đăng nhập (UC-01)" /> },
  { path: routes.register, element: <PlaceholderPage title="Đăng ký (UC-02)" /> },
  {
    element: (
      <RequireLoggedIn>
        <AppLayout />
      </RequireLoggedIn>
    ),
    children: [
      { path: routes.home, element: <HomePage /> },
      { path: routes.courts, element: <SchedulePage /> },
      { path: routes.courtSchedule, element: <Navigate to={routes.courts} replace /> },
      { path: routes.support, element: <SupportPage /> },
      { path: routes.account, element: <AccountPage /> },
      { path: routes.proPlan, element: <PlaceholderPage title="Gói Pro (UC-06)" /> },
      {
        path: routes.myBookings,
        element: (
          <RequireAuth>
            <MyBookingsPage />
          </RequireAuth>
        ),
      },
      {
        path: routes.bookingDetail,
        element: (
          <RequireAuth>
            <BookingDetailPage />
          </RequireAuth>
        ),
      },
      {
        path: routes.ownerDispatch,
        element: (
          <RequireOwner>
            <PlaceholderPage title="Điều phối sân (UC-09..13)" />
          </RequireOwner>
        ),
      },
      {
        path: routes.ownerCourts,
        element: (
          <RequireOwner>
            <PlaceholderPage title="Cấu hình sân & giá (UC-14)" />
          </RequireOwner>
        ),
      },
      {
        path: routes.ownerRevenue,
        element: (
          <RequireOwner>
            <PlaceholderPage title="Thống kê doanh thu (UC-15)" />
          </RequireOwner>
        ),
      },
      { path: routes.ownerSchedule, element: <Navigate to={routes.ownerDispatch} replace /> },
      { path: routes.ownerSettings, element: <Navigate to={routes.ownerCourts} replace /> },
      { path: routes.ownerReports, element: <Navigate to={routes.ownerRevenue} replace /> },
      { path: '*', element: <Navigate to={routes.home} replace /> },
    ],
  },
]);
