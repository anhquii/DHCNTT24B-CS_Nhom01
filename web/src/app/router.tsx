import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AuthPage } from '../features/uc-01-02-dang-nhap/AuthPage'
import { RequireAuth, RequireOwner } from '../features/uc-01-02-dang-nhap/RequireAuth'
import { SchedulePage } from '../features/uc-03-lich-san/SchedulePage'
import { ProMembershipPage } from '../features/uc-06-goi-pro/ProMembershipPage'
import { MyBookingsPage } from '../features/uc-07-08-lich-dat/MyBookingsPage'
import { OwnerConfigPage } from '../features/uc-14-cau-hinh-san-gia/OwnerConfigPage'
import { OwnerRevenuePage } from '../features/uc-15-thong-ke-doanh-thu/OwnerRevenuePage'
import { AppLayout } from './AppLayout'
import { PlaceholderPage } from './PlaceholderPage'
import { routes } from './routes'

/**
 * Bảng route. Mỗi người thay PlaceholderPage bằng màn trong web/src/features/<uc>/ của mình.
 */
export const router = createBrowserRouter([
  { path: routes.login, element: <AuthPage mode="login" /> },
  { path: routes.register, element: <AuthPage mode="register" /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to={routes.courtSchedule} replace /> },
      { path: routes.courtSchedule, element: <SchedulePage /> },
      {
        path: routes.myBookings,
        element: (
          <RequireAuth>
            <MyBookingsPage />
          </RequireAuth>
        ),
      },
      {
        path: routes.proPlan,
        element: (
          <RequireAuth>
            <ProMembershipPage />
          </RequireAuth>
        ),
      },
      {
        path: routes.ownerSchedule,
        element: (
          <RequireOwner>
            <PlaceholderPage title="Điều phối sân" />
          </RequireOwner>
        ),
      },
      {
        path: routes.ownerSettings,
        element: (
          <RequireOwner>
            <OwnerConfigPage />
          </RequireOwner>
        ),
      },
      {
        path: routes.ownerReports,
        element: (
          <RequireOwner>
            <OwnerRevenuePage />
          </RequireOwner>
        ),
      },
    ],
  },
])
