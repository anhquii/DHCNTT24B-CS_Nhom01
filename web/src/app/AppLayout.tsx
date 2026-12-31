import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { List, Racquet, SignOut, UserCircle, X } from '@phosphor-icons/react';
import { useAuth } from '../auth/useAuth';
import { AuthModal } from '../features/uc-01-02-dang-nhap/AuthModal';
import { Modal } from '../shared/Feedback';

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
    navigate('/', { replace: true });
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
    syncIndicator();
    const raf = requestAnimationFrame(syncIndicator);
    window.addEventListener('resize', syncIndicator);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncIndicator);
    };
  }, [location.pathname, isOwner, scrolled, syncIndicator]);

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
            to={isOwner ? '/owner/courts' : '/'}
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

          {/* Điều hướng theo đúng vai trò (file 05 mục 7): aria-current="page" do NavLink tự gắn */}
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
                <NavLink to="/owner/courts" className={navClass} onClick={close}>
                  Cấu hình
                </NavLink>
                <NavLink to="/owner/revenue" className={navClass} onClick={close}>
                  Thống kê
                </NavLink>
              </>
            ) : (
              <>
                <NavLink to="/my-bookings" className={navClass} onClick={close}>
                  Lịch đặt của tôi
                </NavLink>
                <NavLink to="/pro" className={navClass} onClick={close}>
                  Gói Pro
                </NavLink>
                <NavLink to="/terms" className={navClass} onClick={close}>
                  Điều khoản
                </NavLink>
              </>
            )}

            {!user && (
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
                            <Link to="/owner/courts" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                              Cấu hình sân &amp; Giá
                            </Link>
                            <Link to="/owner/revenue" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                              Thống kê doanh thu
                            </Link>
                          </>
                        ) : (
                          <>
                            <Link to="/my-bookings" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                              Lịch đặt của tôi
                            </Link>
                            <Link to="/pro" className="topbar-dropdown-item" role="menuitem" onClick={close}>
                              Mua Gói Pro
                            </Link>
                          </>
                        )}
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
              {menuOpen ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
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
    </div>
  );
}
