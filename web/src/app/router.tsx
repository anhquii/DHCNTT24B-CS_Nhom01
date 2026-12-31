import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RequireAuth, RequireOwner } from '../auth/RequireAuth';
import { ProMembershipPage } from '../features/uc-06-goi-pro/ProMembershipPage';
import { BookingDetailPage } from '../features/uc-07-08-lich-dat/BookingDetailPage';
import { MyBookingsPage } from '../features/uc-07-08-lich-dat/MyBookingsPage';
import { OwnerConfigPage } from '../features/uc-14-cau-hinh-san-gia/OwnerConfigPage';
import { OwnerRevenuePage } from '../features/uc-15-thong-ke-doanh-thu/OwnerRevenuePage';
import { AccountPage } from './AccountPage';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { LegacyAuthRedirect } from './LegacyAuthRedirect';
import { TermsPage } from './TermsPage';
import { routes } from './routes';

export const router = createBrowserRouter([
  { path: '/login', element: <LegacyAuthRedirect mode="login" /> },
  { path: '/register', element: <LegacyAuthRedirect mode="register" /> },
  {
    element: <AppLayout />,
    children: [
      { path: routes.home, element: <HomePage /> },
      { path: routes.courts, element: <Navigate to={routes.home} replace /> },
      { path: routes.courtSchedule, element: <Navigate to={routes.home} replace /> },
      { path: routes.terms, element: <TermsPage /> },
      { path: routes.support, element: <Navigate to={routes.terms} replace /> },
      { path: routes.account, element: <AccountPage /> },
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
      { path: routes.ownerDispatch, element: <Navigate to={routes.ownerCourts} replace /> },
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
      { path: routes.ownerSchedule, element: <Navigate to={routes.ownerCourts} replace /> },
      { path: routes.ownerSettings, element: <Navigate to={routes.ownerCourts} replace /> },
      { path: routes.ownerReports, element: <Navigate to={routes.ownerRevenue} replace /> },
      { path: '*', element: <Navigate to={routes.home} replace /> },
    ],
  },
]);
