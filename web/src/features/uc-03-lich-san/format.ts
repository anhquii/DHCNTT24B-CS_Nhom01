import type { SelectedSlot } from './types'

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** Định dạng tiền chuẩn SportHub: 120.000đ (không dùng Intl currency). */
export function formatMoney(amount: number): string {
  const rounded = Math.round(amount)
  const sign = rounded < 0 ? '-' : ''
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${digits}đ`
}

/** Lấy ngày hôm nay theo múi giờ Việt Nam (UTC+7) dạng YYYY-MM-DD. */
export function getTodayIso(now: Date = new Date()): string {
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  const y = vnTime.getUTCFullYear()
  const m = pad2(vnTime.getUTCMonth() + 1)
  const d = pad2(vnTime.getUTCDate())
  return `${y}-${m}-${d}`
}

/** Cộng/trừ số ngày từ chuỗi YYYY-MM-DD. */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

export function formatDateVn(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  if (!y || !m || !d) return isoDate
  return `${d}/${m}/${y}`
}

export function slotKey(courtId: number, hour: number): string {
  return `${courtId}-${hour}`
}

/**
 * Kiểm tra quy tắc chống đặt xen kẽ 1 giờ cho Gói Thường (BR-006, E-SportHub-003):
 * trên cùng một sân trong cùng một ngày, không chọn 2 khung giờ cách nhau đúng 1 tiếng.
 */
export function hasAlternateHourGap(slots: SelectedSlot[], courtId: number): boolean {
  const hours = slots
    .filter((s) => s.courtId === courtId)
    .map((s) => s.hour)
    .sort((a, b) => a - b)

  for (let i = 1; i < hours.length; i++) {
    if (hours[i] - hours[i - 1] === 2) return true
  }
  return false
}
