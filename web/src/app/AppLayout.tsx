import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { List, Racquet, SignOut, UserCircle, X } from '@phosphor-icons/react';
import { useAuth } from '../auth/useAuth';
import { AuthModal } from '../features/uc-01-02-dang-nhap/AuthModal';
import { Modal } from '../shared/Feedback';
import { routes } from './routes';
import styles from './AppLayout.module.css';

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [indicator, setIndicator] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });

  const accountMenuRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const { user, signOut, openAuthModal } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const close = () => {
    setMenuOpen(false);
    setAccountMenuOpen(false);
  };

  // Mở khung Đăng nhập / Đăng ký ngay trên Trang chủ khi có ?auth=login|register (hoặc bị đẩy từ trang cần quyền)
  useEffect(() => {
    const authParam = searchParams.get('auth');
    if (authParam !== 'login' && authParam !== 'register') return;
    const redirectParam = searchParams.get('redirect');
    const expiredParam = searchParams.get('expired') === '1';

    if (!user) {
      openAuthModal(authParam, {
        redirectTo: redirectParam,
        expired: expiredParam,
      });
    }

    const cleaned = new URLSearchParams(searchParams);
    cleaned.delete('auth');
    cleaned.delete('redirect');
    cleaned.delete('expired');
    setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams, openAuthModal, user]);

  const requestSignOut = () => {
    close();
    setLogoutConfirmOpen(true);
  };

  const confirmSignOut = () => {
    setLogoutConfirmOpen(false);
    signOut();
    navigate(routes.home, { replace: true });
  };

  const isHomePage = location.pathname === routes.home;
  const isHeroOverlay = isHomePage && !scrolled && !menuOpen;
  const isOwner = user?.role === 'OWNER';

  useEffect(() => {
    if (isOwner) return;
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname, isOwner]);

  // Hiệu ứng lướt tới đâu trang hiện dần tới đó (scroll-reveal + tự bắt các phần tử render sau khi tải API)
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const observed = new WeakSet<Element>();
    const revealAll = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
        el.classList.add('is-revealed');
      });
    };

    if (reduced || typeof IntersectionObserver === 'undefined') {
      revealAll(document);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
    );

    const scan = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-revealed)').forEach((el) => {
        if (observed.has(el)) return;
        observed.add(el);
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.95) {
          requestAnimationFrame(() => el.classList.add('is-revealed'));
        } else {
          observer.observe(el);
        }
      });
    };

    scan(document);

    const mutationObserver = new MutationObserver(() => scan(document));
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      observer.disconnect();
    };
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

  // Thanh trượt pill động giữa các mục điều hướng (khớp khung video mẫu)
  const syncIndicator = useCallback(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const activeLink = navEl.querySelector<HTMLElement>('a.nav-link.active');
    if (!activeLink) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setIndicator({
      left: activeLink.offsetLeft,
      width: activeLink.offsetWidth,
      visible: true,
    });
  }, []);

  useLayoutEffect(() => {
    if (isOwner) return;
    syncIndicator();
    const raf = requestAnimationFrame(syncIndicator);
    window.addEventListener('resize', syncIndicator);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncIndicator);
    };
  }, [location.pathname, isOwner, scrolled, syncIndicator]);

  const logoutModal = (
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
            Đăng xuất
          </button>
        </>
      }
    >
      <p style={{ margin: 0 }}>Bạn có chắc chắn muốn đăng xuất khỏi tài khoản SportHub?</p>
    </Modal>
  );

  // Khung Chủ sân (OWNER): Sidebar tối #111113 rộng 212px bên trái (file 05 mục 4, Figma A00 & A01)
  if (isOwner && user) {
    const ownerNavItems = [
      { to: routes.ownerOverview, label: 'Tổng quan', end: true },
      { to: routes.ownerDispatch, label: 'Điều phối sân', end: false },
      { to: routes.ownerCourts, label: 'Cấu hình sân & giá', end: false },
      { to: routes.ownerRevenue, label: 'Thống kê doanh thu', end: false },
    ];

    return (
      <div className={styles.ownerShell}>
        <div className={styles.ownerMobileHeader}>
          <Link to={routes.ownerOverview} className={styles.brandLink} onClick={close}>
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
              <Link to={routes.ownerOverview} className={styles.brandLink} onClick={close}>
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
                  onClick={close}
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
                onClick={requestSignOut}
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

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `nav-link ed-nav-link ${isActive ? 'active nav-link-current' : ''}`;

  return (
    <div className="app-shell ed-app-shell">
      <header
        className={`topbar ed-topbar ${isHomePage ? 'ed-topbar-home' : 'ed-topbar-inner-page'} ${
          isHeroOverlay ? 'ed-topbar-transparent' : 'ed-topbar-floating'
        }`}
      >
        <div className="ed-topbar-frame">
          <Link
            to={routes.home}
            className="brand ed-brand"
            onClick={() => {
              close();
              if (isHomePage) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          >
            <span className="ed-brand-mark" aria-hidden="true">
              <Racquet size={17} weight="regular" />
            </span>
            <span className="ed-brand-name">SportHub</span>
          </Link>

          <nav
            ref={navRef}
            className={`nav ed-nav ${menuOpen ? 'nav-open' : ''}`}
            aria-label="Điều hướng chính"
          >
            <span
              className="ed-nav-indicator"
              aria-hidden="true"
              style={{
                transform: `translateX(${indicator.left}px)`,
                width: `${indicator.width}px`,
                opacity: indicator.visible ? 1 : 0,
              }}
            />

            <NavLink
              to={routes.home}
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

            <NavLink to={routes.courts} className={navClass} onClick={close}>
              Lịch sân
            </NavLink>
            <NavLink to={routes.myBookings} className={navClass} onClick={close}>
              Lịch đặt của tôi
            </NavLink>
            <NavLink to={routes.proPlan} className={navClass} onClick={close}>
              Gói Pro
            </NavLink>
            <NavLink to={routes.terms} className={navClass} onClick={close}>
              Điều khoản
            </NavLink>

            {user ? (
              <>
                <NavLink
                  to={routes.account}
                  className={({ isActive }) => `${navClass({ isActive })} nav-link-mobile-only`}
                  onClick={close}
                >
                  Tài khoản của tôi
                </NavLink>
                <button
                  type="button"
                  className="nav-link ed-nav-link nav-link-mobile-only is-danger"
                  onClick={requestSignOut}
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <button
                type="button"
                className="nav-link ed-nav-link nav-link-mobile-only"
                onClick={() => {
                  close();
                  openAuthModal('login');
                }}
              >
                Đăng nhập / Đăng ký
              </button>
            )}
          </nav>

          <div className="topbar-right ed-topbar-right">
            <div className="topbar-actions ed-topbar-actions">
              {user ? (
                <>
                  <div className="topbar-account-wrap" ref={accountMenuRef}>
                    <button
                      type="button"
                      className="ed-user-pill"
                      aria-expanded={accountMenuOpen}
                      aria-label={`Tài khoản ${user.fullName}`}
                      onClick={() => setAccountMenuOpen((open) => !open)}
                    >
                      <span className="ed-user-dot" aria-hidden="true" />
                      <span>{user.fullName}</span>
                    </button>

                    {accountMenuOpen && (
                      <div className="topbar-account-dropdown ed-dropdown" role="menu">
                        <div className="topbar-account-meta">
                          <strong>{user.fullName}</strong>
                          <span
                            className={`topbar-tier-tag ${
                              user.tier === 'PRO' ? 'is-pro' : 'is-regular'
                            }`}
                          >
                            {user.tier}
                          </span>
                        </div>
                        <Link to={routes.account} className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Tài khoản của tôi
                        </Link>
                        <Link to={routes.courts} className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Đặt sân trực tuyến
                        </Link>
                        <Link to={routes.myBookings} className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Lịch đặt của tôi
                        </Link>
                        <Link to={routes.proPlan} className="topbar-dropdown-item" role="menuitem" onClick={close}>
                          Mua Gói Pro
                        </Link>
                        <button
                          type="button"
                          className="topbar-dropdown-item is-danger"
                          role="menuitem"
                          onClick={requestSignOut}
                        >
                          Đăng xuất
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="ed-logout-pill"
                    onClick={requestSignOut}
                    aria-label="Đăng xuất"
                  >
                    <SignOut size={16} weight="regular" aria-hidden="true" />
                    <span>Đăng xuất</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="ed-login-trigger"
                  onClick={() => {
                    close();
                    openAuthModal('login');
                  }}
                >
                  <UserCircle size={20} weight="regular" aria-hidden="true" />
                  <span>Đăng nhập</span>
                </button>
              )}
            </div>

            <button
              type="button"
              className="menu-toggle ed-menu-toggle"
              aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <main className={`container main-content ${isHomePage ? 'main-content-home ed-main-home' : 'ed-main-inner'}`}>
        <Outlet />
      </main>

      <footer className="ed-footer-wrap">
        <div className="ed-footer-card" data-reveal="up">
          <div className="ed-footer-compact">
            <div className="ed-footer-left">
              <h2 className="ed-footer-headline">
                Trận cầu của bạn, <span className="ed-serif-italic">sẵn sàng mọi lúc.</span>
              </h2>
              <div className="ed-footer-pills">
                <a href="mailto:cskh@sporthub.vn" className="ed-footer-contact-pill">
                  cskh@sporthub.vn
                </a>
              </div>
            </div>

            <div className="ed-footer-right">
              <div>SportHub — Hệ thống đặt sân cầu lông trực tuyến</div>
              <div>08:00 – 22:00 · 783 Phạm Hữu Lầu, Cao Lãnh, Đồng Tháp</div>
            </div>
          </div>
        </div>
      </footer>

      <AuthModal />
      {logoutModal}
    </div>
  );
}
