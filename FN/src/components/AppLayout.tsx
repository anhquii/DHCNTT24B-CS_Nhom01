import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  IconCourtGrid,
  IconHome,
  IconMemberCard,
  IconOrderTicket,
  IconUser,
} from './Icons';

export function AppLayout() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const close = () => setMenuOpen(false);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand" onClick={close}>
            <span className="brand-mark" aria-hidden>
              <IconCourtGrid width={22} height={22} />
            </span>
            <span className="brand-text">
              <span className="brand-title">SportHub</span>
              <span className="brand-subtitle">Hẹn nhau ra sân, để đam mê bùng cháy</span>
            </span>
          </Link>

          <button
            type="button"
            className="menu-toggle"
            aria-label="Mở menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            ☰
          </button>

          <nav className={`nav ${menuOpen ? 'nav-open' : ''}`} aria-label="Điều hướng chính">
            <NavLink to="/" end className="nav-link" onClick={close}>
              <IconHome />
              <span>Trang chủ</span>
            </NavLink>

            <NavLink to="/courts" className="nav-link" onClick={close}>
              <IconCourtGrid width={18} height={18} />
              <span>Sân cầu lông</span>
            </NavLink>

            {/* Mục bổ sung cho thanh điều hướng desktop rộng */}
            <NavLink to="/my-bookings" className="nav-link nav-link-desktop" onClick={close}>
              <IconOrderTicket width={18} height={18} />
              <span>Đơn của tôi</span>
            </NavLink>

            <NavLink to="/pro" className="nav-link nav-link-desktop" onClick={close}>
              <IconMemberCard width={18} height={18} />
              <span>Thẻ Pro</span>
            </NavLink>

            <NavLink to="/account" className="nav-link" onClick={close}>
              <IconUser />
              <span>Tài khoản</span>
              {user && <i className="nav-user-dot" title={`Đã đăng nhập: ${user.fullName}`} />}
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="container main-content">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand" onClick={close}>
              <span className="brand-mark" aria-hidden>
                <IconCourtGrid width={22} height={22} />
              </span>
              <span className="brand-text">
                <span className="brand-title">SportHub</span>
                <span className="brand-subtitle">Hẹn nhau ra sân, để đam mê bùng cháy</span>
              </span>
            </Link>
            <p className="footer-desc">
              Hệ thống đặt sân cầu lông trực tuyến — tra cứu lịch trống 6 sân, giữ khung giờ
              yêu thích và nhận sân nhanh bằng mã QR Check-in.
            </p>
          </div>

          <nav className="footer-col" aria-label="Dịch vụ">
            <h3>Dịch vụ</h3>
            <Link to="/courts">Lịch sân &amp; Bảng giá</Link>
            <Link to="/my-bookings">Đơn của tôi</Link>
            <Link to="/pro">Thẻ hội viên Pro</Link>
            <Link to="/account">Tài khoản</Link>
          </nav>

          <nav className="footer-col" aria-label="Hỗ trợ">
            <h3>Hỗ trợ</h3>
            <Link to="/support">CSKH trực tuyến</Link>
            <a href="tel:19006868">Hotline: 1900 6868</a>
            <span>Mở cửa 08:00 – 22:00 mỗi ngày</span>
            <span>cskh@thoigiancaulong.vn</span>
          </nav>
        </div>

        <div className="container footer-bottom">
          <span>© 2026 SportHub – Hệ thống đặt sân cầu lông trực tuyến</span>
          <span>Đặt sân dễ dàng · Vung vợt hết mình</span>
        </div>
      </footer>
    </div>
  );
}
