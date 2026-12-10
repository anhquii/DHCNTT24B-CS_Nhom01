import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { AppLayout } from './components/AppLayout';
import { ToastProvider } from './components/Feedback';
import { AccountPage } from './pages/AccountPage';
import { BookingDetailPage } from './pages/BookingDetailPage';
import { HomePage } from './pages/HomePage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { ProMembershipPage } from './pages/ProMembershipPage';
import { SchedulePage } from './pages/SchedulePage';
import { SupportPage } from './pages/SupportPage';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/courts" element={<SchedulePage />} />
              <Route path="/schedule" element={<Navigate to="/courts" replace />} />
              <Route path="/support" element={<SupportPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/pro" element={<ProMembershipPage />} />
              <Route
                path="/my-bookings"
                element={<RequireAuth><MyBookingsPage /></RequireAuth>}
              />
              <Route
                path="/my-bookings/:id"
                element={<RequireAuth><BookingDetailPage /></RequireAuth>}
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
