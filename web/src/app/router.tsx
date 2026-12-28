import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RequireAuth, RequireLoggedIn, RequireOwner } from '../auth/RequireAuth';
import { AuthPage } from '../features/uc-01-02-dang-nhap/AuthPage';
import { OwnerDispatchPage } from '../features/uc-03-lich-san/OwnerDispatchPage';
import { SchedulePage } from '../features/uc-03-lich-san/SchedulePage';
import { ProMembershipPage } from '../features/uc-06-goi-pro/ProMembershipPage';
import { BookingDetailPage } from '../features/uc-07-08-lich-dat/BookingDetailPage';
import { MyBookingsPage } from '../features/uc-07-08-lich-dat/MyBookingsPage';
import { OwnerConfigPage } from '../features/uc-14-cau-hinh-san-gia/OwnerConfigPage';
import { OwnerRevenuePage } from '../features/uc-15-thong-ke-doanh-thu/OwnerRevenuePage';
import { WalletPage } from '../features/wallet/WalletPage';
import { AccountPage } from './AccountPage';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { SupportPage } from './SupportPage';
import { routes } from './routes';

/**
 * Bảng route toàn bài sau khi ghép đủ 6 nhánh UC (UC-01/02, UC-03, UC-06, UC-07/08, UC-14, UC-15).
 */
export const router = createBrowserRouter([
  { path: routes.login, element: <AuthPage mode="login" /> },
  { path: routes.register, element: <AuthPage mode="register" /> },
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
      {
        path: routes.wallet,
        element: (
          <RequireAuth>
            <WalletPage />
          </RequireAuth>
        ),
      },
      { path: routes.proPlan, element: <ProMembershipPage /> },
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
            <OwnerDispatchPage />
          </RequireOwner>
        ),
      },
      {
        path: routes.ownerCourts,
        element: (
          <RequireOwner>
            <OwnerConfigPage />
          </RequireOwner>
        ),
      },
      {
        path: routes.ownerRevenue,
        element: (
          <RequireOwner>
            <OwnerRevenuePage />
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
