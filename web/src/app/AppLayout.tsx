import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { List, SignOut, X } from '@phosphor-icons/react';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../shared/Feedback';
import { IconArrowRight, IconCourtGrid, IconMapPin, IconUser } from '../shared/Icons';

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const close = () => {
    setMenuOpen(false);
    setAccountMenuOpen(false);
  };

  const requestSignOut = () => {
    close();
    setLogoutConfirmOpen(true);
  };

  const confirmSignOut = () => {
    setLogoutConfirmOpen(false);
    signOut();
    navigate('/login', { replace: true });
  };

  const isHomePage = location.pathname === '/';
  const isHeroOverlay = isHomePage && !scrolled && !menuOpen;
  const isOwner = user?.role === 'OWNER';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [accountMenuOpen]);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `nav-link ${isActive ? 'active nav-link-current' : ''}`;

  return (
    <div className="app-shell">
      <header
        className={`topbar ${isHomePage ? 'topbar-overlay' : ''} ${isHeroOverlay ? 'topbar-transparent' : 'topbar-solid'}`}
      >
        <div className="container topbar-inner">
          <Link
            to={isOwner ? '/owner/dispatch' : '/'}
            className="brand"
            onClick={() => {
              close();
              if (isHomePage) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              <IconCourtGrid width={20} height={20} />
            </span>
            <span className="brand-text">
              <span className="brand-title">SportHub</span>
              <span className="brand-subtitle">Hệ thống đặt sân cầu lông trực tuyến</span>
            </span>
          </Link>

          {/* Điều hướng theo đúng vai trò (file 05 mục 7): aria-current="page" do NavLink tự gắn */}
          <nav className={`nav ${menuOpen ? 'nav-open' : ''}`} aria-label="Điều hướng chính">
            <NavLink
              to="/"
              end
              className={navClass}
              onClick={() => {
                close();
                if (isHomePage) {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
            >
              Trang chủ
            </NavLink>

            {isOwner ? (
              <>
                <NavLink to="/owner/dispatch" className={navClass} onClick={close}>
                  Điều phối sân
                </NavLink>
                <NavLink to="/owner/courts" className={navClass} onClick={close}>
                  Cấu hình
                </NavLink>
                <NavLink to="/owner/revenue" className={navClass} onClick={close}>
                  Thống kê
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/courts" className={navClass} onClick={close}>
                  Lịch sân
                </NavLink>
                <NavLink to="/my-bookings" className={navClass} onClick={close}>
                  Lịch đặt của tôi
                </NavLink>
                <NavLink to="/pro" className={navClass} onClick={close}>
                  Mua Gói Pro
                </NavLink>
              </>
            )}

            {!user && (
              <NavLink to="/login" className="nav-link nav-link-mobile-only" onClick={close}>
                Đăng nhập / Đăng ký
              </NavLink>
            )}
          </nav>

          <div className="topbar-right">
            <div className="topbar-actions">
              {user ? (
                <Link to="/account" className="topbar-user-name" onClick={close} title={user.fullName}>
                  {user.fullName}
                </Link>
              ) : (
                <Link to="/login" className="topbar-gold-btn" onClick={close}>
                  <span>Đăng nhập</span>
                  <IconArrowRight width={16} height={16} />
                </Link>
              )}

              <div className="topbar-account-wrap" ref={accountMenuRef}>
                <button
                  type="button"
                  className="topbar-icon-btn"
                  aria-label="Menu tài khoản"
                  aria-expanded={accountMenuOpen}
                  title={user ? `${user.fullName} (${isOwner ? 'OWNER' : user.tier})` : 'Tài khoản'}
                  onClick={() => setAccountMenuOpen((open) => !open)}
                >
                  <IconUser width={18} height={18} />
                </button>

                {accountMenuOpen && (
                  <div className="topbar-account-dropdown" role="menu">
                    {user ? (
                      <>
                        <div className="topbar-account-meta">
                          <strong>{user.fullName}</strong>
                          <span
                            className={`topbar-tier-tag ${
                              isOwner
                                ? 'is-owner'
                                : user.tier === 'PRO'
                                  ? 'is-pro'
                                  : 'is-regular'
                            }`}
                          >
                            {isOwner ? 'OWNER' : user.tier}
                          </span>
                        </div>
                        <Link to="/account" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Tài khoản của tôi
                        </Link>
                        {isOwner ? (
                          <>
                            <Link to="/owner/dispatch" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                              Điều phối sân
                            </Link>
                            <Link to="/owner/courts" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                              Cấu hình sân &amp; Giá
                            </Link>
                            <Link to="/owner/revenue" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                              Thống kê doanh thu
                            </Link>
                          </>
                        ) : (
                          <Link to="/my-bookings" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                            Lịch đặt của tôi
                          </Link>
                        )}
                        <button
                          type="button"
                          className="topbar-dropdown-item is-danger"
                          role="menuitem"
                          onClick={requestSignOut}
                        >
                          Đăng xuất
                        </button>
                      </>
                    ) : (
                      <>
                        <Link to="/login" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Đăng nhập
                        </Link>
                        <Link to="/register" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Đăng ký tài khoản
                        </Link>
                        <Link to="/my-bookings" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Lịch đặt của tôi
                        </Link>
                      </>
                    )}
                  </div>
                )}
              </div>

              {user && (
                <button
                  type="button"
                  className="topbar-logout-btn"
                  onClick={requestSignOut}
                >
                  <SignOut size={16} aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>

            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <main className={`container main-content ${isHomePage ? 'main-content-home' : ''}`}>
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand" onClick={close}>
              <span className="brand-mark" aria-hidden="true">
                <IconCourtGrid width={22} height={22} />
              </span>
              <span className="brand-text">
                <span className="brand-title">SportHub</span>
                <span className="brand-subtitle">Hệ thống đặt sân cầu lông trực tuyến</span>
              </span>
            </Link>
            <p className="footer-desc">
              Hệ thống đặt sân cầu lông trực tuyến — tra cứu lịch trống 6 sân, đặt khung giờ
              yêu thích và nhận sân nhanh bằng mã QR Check-in.
            </p>
          </div>

          <nav className="footer-col" aria-label="Dịch vụ">
            <h3>Dịch vụ</h3>
            <Link to="/courts">Lịch sân &amp; Bảng giá</Link>
            <Link to="/my-bookings">Lịch đặt của tôi</Link>
            <Link to="/pro">Mua Gói Pro</Link>
            <Link to="/account">Tài khoản</Link>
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

      <Modal
        open={logoutConfirmOpen}
        title="Xác nhận đăng xuất"
        onClose={() => setLogoutConfirmOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setLogoutConfirmOpen(false)}>
              Hủy
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmSignOut}>
              OK
            </button>
          </>
        }
      >
        <p style={{ margin: 0 }}>Bạn có chắc chắn muốn đăng xuất?</p>
      </Modal>
    </div>
  );
}
