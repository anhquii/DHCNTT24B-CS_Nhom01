import { NavLink, Outlet } from 'react-router-dom'
import { navByRole, type Role } from './routes'
import styles from './AppLayout.module.css'

// TODO(UC-01/02): lấy vai trò từ phiên đăng nhập thay vì cố định
const currentRole: Role = 'CUSTOMER'

/** Khung chung: thanh điều hướng theo vai trò và vùng nội dung. */
export function AppLayout() {
  return (
    <>
      <header className={styles.header}>
        <span className={styles.brand}>SportHub</span>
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
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  )
}
