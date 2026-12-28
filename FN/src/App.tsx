import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth, RequireLoggedIn, RequireOwner } from './auth/RequireAuth';
import { AppLayout } from './components/AppLayout';
import { ToastProvider } from './components/Feedback';
import { AccountPage } from './pages/AccountPage';
import { AuthPage } from './pages/AuthPage';
import { BookingDetailPage } from './pages/BookingDetailPage';
import { HomePage } from './pages/HomePage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { OwnerConfigPage } from './pages/OwnerConfigPage';
import { OwnerDispatchPage } from './pages/OwnerDispatchPage';
import { OwnerRevenuePage } from './pages/OwnerRevenuePage';
import { ProMembershipPage } from './pages/ProMembershipPage';
import { SchedulePage } from './pages/SchedulePage';
import { SupportPage } from './pages/SupportPage';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            {/* UC-01 & UC-02: Màn hình Đăng nhập / Đăng ký toàn khung như ảnh thiết kế */}
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />

            {/* Các màn hình chính có Header & Footer — yêu cầu đăng nhập trước */}
            <Route
              element={
                <RequireLoggedIn>
                  <AppLayout />
                </RequireLoggedIn>
              }
            >
              <Route path="/" element={<HomePage />} />
              <Route path="/courts" element={<SchedulePage />} />
              <Route path="/schedule" element={<Navigate to="/courts" replace />} />
              <Route path="/support" element={<SupportPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/pro" element={<ProMembershipPage />} />
              <Route
                path="/my-bookings"
                element={
                  <RequireAuth>
                    <MyBookingsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/my-bookings/:id"
                element={
                  <RequireAuth>
                    <BookingDetailPage />
                  </RequireAuth>
                }
              />

              {/* UC-09..15: Màn hình Quản trị dành cho Chủ sân (OWNER) */}
              <Route
                path="/owner/dispatch"
                element={
                  <RequireOwner>
                    <OwnerDispatchPage />
                  </RequireOwner>
                }
              />
              <Route
                path="/owner/courts"
                element={
                  <RequireOwner>
                    <OwnerConfigPage />
                  </RequireOwner>
                }
              />
              <Route
                path="/owner/revenue"
                element={
                  <RequireOwner>
                    <OwnerRevenuePage />
                  </RequireOwner>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
