import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/uc-01-02-dang-nhap/authContext'
import { navByRole, routes, type Role } from './routes'
import styles from './AppLayout.module.css'

/** Khung chung: thanh điều hướng theo vai trò và vùng nội dung. */
export function AppLayout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const currentRole: Role = user?.role ?? 'CUSTOMER'

  const handleSignOut = async () => {
    await signOut()
    void navigate(routes.courtSchedule)
  }

  return (
    <>
      <header className={styles.header}>
        <Link
          to={currentRole === 'OWNER' ? routes.ownerSchedule : routes.courtSchedule}
          className={styles.brand}
        >
          SportHub
        </Link>
        <nav className={styles.nav} aria-label="Điều hướng chính">
          {navByRole[currentRole].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.actions}>
          {user ? (
            <>
              <span className={styles.userName}>{user.fullName}</span>
              <button
                type="button"
                className={styles.logoutBtn}
                onClick={() => void handleSignOut()}
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link to={routes.login} className={styles.link}>
                Đăng nhập
              </Link>
              <Link to={routes.register} className={styles.primaryLink}>
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  )
}
