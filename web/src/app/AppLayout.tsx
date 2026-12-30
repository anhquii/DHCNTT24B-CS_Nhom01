import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { List, X } from '@phosphor-icons/react';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../shared/Feedback';
import { IconCourtGrid, IconMapPin } from '../shared/Icons';
import { routes } from './routes';
import styles from './AppLayout.module.css';

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const closeMenu = () => setMenuOpen(false);
  const isOwner = user?.role === 'OWNER';
  const isHomePage = location.pathname === routes.home;

  const confirmSignOut = () => {
    setLogoutConfirmOpen(false);
    signOut();
    navigate(routes.login, { replace: true });
  };

  const logoutModal = (
    <Modal
      open={logoutConfirmOpen}
      title="Xác nhận đăng xuất"
      onClose={() => setLogoutConfirmOpen(false)}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setLogoutConfirmOpen(false)}
          >
            Hủy
          </button>
          <button type="button" className="btn btn-danger" onClick={confirmSignOut}>
            Đăng xuất
          </button>
        </>
      }
    >
      <p style={{ margin: 0 }}>Bạn có chắc chắn muốn đăng xuất khỏi phiên làm việc này?</p>
    </Modal>
  );

  // Khung Chủ sân (OWNER): Sidebar tối #111113 rộng 212px bên trái (file 05 mục 4, Figma A00 & A01)
  if (isOwner) {
    const ownerNavItems = [
      { to: routes.ownerOverview, label: 'Tổng quan', end: true },
      { to: routes.ownerDispatch, label: 'Điều phối sân', end: false },
      { to: routes.ownerCourts, label: 'Cấu hình sân & giá', end: false },
      { to: routes.ownerRevenue, label: 'Thống kê doanh thu', end: false },
    ];

    return (
      <div className={styles.ownerShell}>
        <div className={styles.ownerMobileHeader}>
          <Link to={routes.ownerOverview} className={styles.brandLink} onClick={closeMenu}>
            <span className={styles.brandBar} aria-hidden="true" />
            <span className={styles.brandTitle}>SportHub</span>
            <span className={styles.brandRoleBadge}>QUẦY</span>
          </Link>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            aria-label={menuOpen ? 'Đóng menu quản trị' : 'Mở menu quản trị'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
            <span>Menu</span>
          </button>
        </div>

        <aside
          className={`${styles.ownerSidebar} ${menuOpen ? styles.ownerSidebarOpen : ''}`}
          aria-label="Thanh điều hướng Chủ sân"
        >
          <div className={styles.sidebarTop}>
            <div className={styles.sidebarBrand}>
              <Link to={routes.ownerOverview} className={styles.brandLink} onClick={closeMenu}>
                <span className={styles.brandBar} aria-hidden="true" />
                <span className={styles.brandTitle}>SportHub</span>
                <span className={styles.brandRoleBadge}>QUẦY</span>
              </Link>
            </div>

            <nav className={styles.sidebarMenu} aria-label="Quản trị cơ sở">
              <p className={styles.sidebarSectionLabel}>QUẢN TRỊ</p>
              {ownerNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `${styles.sidebarLink} ${isActive ? styles.sidebarLinkActive : ''}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive && <span className={styles.activeDot} aria-hidden="true" />}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className={styles.sidebarBottom}>
            <p className={styles.ownerName}>Chủ sân · {user.fullName}</p>
            <div className={styles.ownerSubRow}>
              <span>{user.phone || user.email}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className={styles.ownerLogoutInline}
                onClick={() => {
                  closeMenu();
                  setLogoutConfirmOpen(true);
                }}
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </aside>

        <main className={styles.ownerMain}>
          <Outlet />
        </main>

        {logoutModal}
      </div>
    );
  }

  // Khung Khách hàng (CUSTOMER): Thanh trên nền tối #111113 cao 56px (file 05 mục 4, Figma K01 & K02)
  const customerNavClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.customerNavLink} ${isActive ? styles.customerNavLinkActive : ''}`;

  return (
    <div className={styles.customerShell}>
      <header className={styles.customerTopbar}>
        <div className={styles.customerTopbarInner}>
          <div className={styles.topbarLeft}>
            <Link to={routes.home} className={styles.brandLink} onClick={closeMenu}>
              <span className={styles.brandBar} aria-hidden="true" />
              <span className={styles.brandTitle}>SportHub</span>
            </Link>

            <nav
              className={`${styles.customerNav} ${menuOpen ? styles.customerNavOpen : ''}`}
              aria-label="Điều hướng chính"
            >
              <NavLink to={routes.courts} className={customerNavClass} onClick={closeMenu}>
                Lịch sân
              </NavLink>
              <NavLink to={routes.myBookings} className={customerNavClass} onClick={closeMenu}>
                Lịch đặt của tôi
              </NavLink>
              <NavLink to={routes.proPlan} className={customerNavClass} onClick={closeMenu}>
                Gói Pro
              </NavLink>
            </nav>
          </div>

          <div className={styles.topbarRight}>
            {user && (
              <>
                <span
                  className={`${styles.tierPill} ${user.tier === 'PRO' ? styles.tierPillPro : ''}`}
                >
                  {user.tier === 'PRO' ? 'Gói Pro' : 'Gói Thường'}
                </span>
                <Link
                  to={routes.account}
                  className={styles.userNameLink}
                  title="Tài khoản của tôi"
                  onClick={closeMenu}
                >
                  {user.fullName}
                </Link>
                <button
                  type="button"
                  className={styles.logoutLinkBtn}
                  onClick={() => {
                    closeMenu();
                    setLogoutConfirmOpen(true);
                  }}
                >
                  Đăng xuất
                </button>
              </>
            )}

            <button
              type="button"
              className={styles.mobileMenuBtn}
              aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      <main
        className={`${styles.customerMain} ${isHomePage ? styles.customerMainHome : ''}`}
      >
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Link to={routes.home} className="brand" onClick={closeMenu}>
              <span className="brand-mark" aria-hidden="true">
                <IconCourtGrid width={22} height={22} />
              </span>
              <span className="brand-text">
                <span className="brand-title">SportHub</span>
                <span className="brand-subtitle">Hệ thống đặt sân cầu lông trực tuyến</span>
              </span>
            </Link>
            <p className="footer-desc">
              Cơ sở 06 sân cầu lông tiêu chuẩn — tra cứu ma trận 14 khung giờ, đặt gộp nhiều sân và
              nhận sân nhanh bằng mã 6 số hoặc QR có chữ ký.
            </p>
          </div>

          <nav className="footer-col" aria-label="Dịch vụ">
            <h3>Dịch vụ</h3>
            <Link to={routes.courts}>Lịch sân &amp; Đặt sân</Link>
            <Link to={routes.myBookings}>Lịch đặt của tôi</Link>
            <Link to={routes.proPlan}>Gói Pro</Link>
            <Link to={routes.account}>Tài khoản</Link>
          </nav>

          <nav className="footer-col" aria-label="Hỗ trợ">
            <h3>Liên hệ</h3>
            <a href="tel:19006868">Hotline: 1900 6868</a>
            <span>Mở cửa 08:00 – 22:00 mỗi ngày</span>
            <span>cskh@sporthub.vn</span>
          </nav>

          <div className="footer-col">
            <h3>Địa chỉ</h3>
            <address className="footer-address">
              <IconMapPin width={16} height={16} className="footer-address-icon" />
              <span>783, Phạm Hữu Lầu, P6, P. Cao Lãnh, Đồng Tháp</span>
            </address>
          </div>
        </div>

        <div className="container footer-bottom">
          <span>© 2026 SportHub – Hệ thống đặt sân cầu lông trực tuyến</span>
          <span>Đặt sân dễ dàng · Vung vợt hết mình</span>
        </div>
      </footer>

      {logoutModal}
    </div>
  );
}
