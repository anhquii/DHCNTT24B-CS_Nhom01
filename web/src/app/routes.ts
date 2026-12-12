/** Địa chỉ từng màn (docs 05 mục 7). Mỗi màn có địa chỉ riêng. */
export const routes = {
  login: '/login',
  register: '/register',
  // CUSTOMER
  courtSchedule: '/schedule',
  myBookings: '/my-bookings',
  proPlan: '/pro',
  // OWNER
  ownerSchedule: '/owner/schedule',
  ownerSettings: '/owner/settings',
  ownerReports: '/owner/reports',
} as const

export type Role = 'CUSTOMER' | 'OWNER'

export interface NavItem {
  to: string
  label: string
}

export const navByRole: Record<Role, NavItem[]> = {
  CUSTOMER: [
    { to: routes.courtSchedule, label: 'Lịch sân' },
    { to: routes.myBookings, label: 'Lịch đặt của tôi' },
    { to: routes.proPlan, label: 'Mua Gói Pro' },
  ],
  OWNER: [
    { to: routes.ownerSchedule, label: 'Điều phối sân' },
    { to: routes.ownerSettings, label: 'Cấu hình' },
    { to: routes.ownerReports, label: 'Thống kê' },
  ],
}
