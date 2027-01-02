import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RequireAuth, RequireOwner } from '../auth/RequireAuth';
import { useAuth } from '../auth/useAuth';
import { BookingSchedulePage } from '../features/uc-04-dat-san/BookingSchedulePage';
import { ProMembershipPage } from '../features/uc-06-goi-pro/ProMembershipPage';
import { BookingDetailPage } from '../features/uc-07-08-lich-dat/BookingDetailPage';
import { MyBookingsPage } from '../features/uc-07-08-lich-dat/MyBookingsPage';
import { OwnerDispatchWorkspacePage } from '../features/uc-09-13-dieu-phoi/OwnerDispatchWorkspacePage';
import { OwnerOverviewPage } from '../features/uc-09-13-dieu-phoi/OwnerOverviewPage';
import { OwnerConfigPage } from '../features/uc-14-cau-hinh-san-gia/OwnerConfigPage';
import { OwnerRevenuePage } from '../features/uc-15-thong-ke-doanh-thu/OwnerRevenuePage';
import { AccountPage } from './AccountPage';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { LegacyAuthRedirect } from './LegacyAuthRedirect';
import { TermsPage } from './TermsPage';
import { routes } from './routes';

/** Chủ sân vào "/" thì mở thẳng Tổng quan A00 theo file 05 mục 5. */
function RoleHomeGate() {
  const { user } = useAuth();
  if (user?.role === 'OWNER') {
    return <Navigate to={routes.ownerOverview} replace />;
  }
  return <HomePage />;
}

export const router = createBrowserRouter([
  { path: '/login', element: <LegacyAuthRedirect mode="login" /> },
  { path: '/register', element: <LegacyAuthRedirect mode="register" /> },
  {
    element: <AppLayout />,
    children: [
      { path: routes.home, element: <RoleHomeGate /> },
      {
        path: routes.courts,
        element: (
          <RequireAuth>
            <BookingSchedulePage />
          </RequireAuth>
        ),
      },
      { path: routes.courtSchedule, element: <Navigate to={routes.courts} replace /> },
      { path: routes.terms, element: <TermsPage /> },
      { path: routes.support, element: <Navigate to={routes.terms} replace /> },
      {
        path: routes.account,
        element: (
          <RequireAuth>
            <AccountPage />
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
        path: routes.ownerOverview,
        element: (
          <RequireOwner>
            <OwnerOverviewPage />
          </RequireOwner>
        ),
      },
      {
        path: routes.ownerDispatch,
        element: (
          <RequireOwner>
            <OwnerDispatchWorkspacePage />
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
