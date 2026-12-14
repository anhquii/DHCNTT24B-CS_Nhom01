import type { BookingStatus } from './types'

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatMoney(amount: number): string {
  const rounded = Math.round(amount)
  const sign = rounded < 0 ? '-' : ''
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${digits}đ`
}

export function formatDateVn(isoDate: string | null): string {
  if (!isoDate) return '—'
  const datePart = isoDate.slice(0, 10)
  const [y, m, d] = datePart.split('-')
  if (!y || !m || !d) return isoDate
  return `${d}/${m}/${y}`
}

export interface StatusDisplay {
  label: string
  tone: 'primary' | 'warning' | 'danger' | 'neutral'
}

export const BOOKING_STATUS_META: Record<BookingStatus, StatusDisplay> = {
  CONFIRMED: { label: 'Đã xác nhận', tone: 'primary' },
  CHECKED_IN: { label: 'Đã nhận sân', tone: 'primary' },
  COMPLETED: { label: 'Hoàn tất', tone: 'neutral' },
  CANCELLED_BY_USER: { label: 'Khách đã hủy', tone: 'warning' },
  CANCELLED_BY_OWNER: { label: 'Chủ sân hủy', tone: 'danger' },
  NO_SHOW_CANCELLED: { label: 'Hủy do quá giờ', tone: 'danger' },
}

export function computeRemainingAmount(totalAmount: number, paidAmount: number): number {
  return Math.max(0, totalAmount - paidAmount)
}
