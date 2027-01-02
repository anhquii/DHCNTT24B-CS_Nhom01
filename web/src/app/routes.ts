/** Địa chỉ từng màn trong ứng dụng SportHub. */
export const routes = {
  home: '/',
  login: '/login',
  register: '/register',
  terms: '/terms',
  support: '/support',
  account: '/account',
  // CUSTOMER
  courts: '/courts',
  courtSchedule: '/schedule',
  myBookings: '/my-bookings',
  bookingDetail: '/my-bookings/:id',
  proPlan: '/pro',
  // OWNER
  ownerOverview: '/owner',
  ownerDispatch: '/owner/dispatch',
  ownerCourts: '/owner/courts',
  ownerRevenue: '/owner/revenue',
  ownerSchedule: '/owner/schedule',
  ownerSettings: '/owner/settings',
  ownerReports: '/owner/reports',
} as const;
