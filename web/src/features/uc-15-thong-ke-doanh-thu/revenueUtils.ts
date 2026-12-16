import type { OwnerRevenueReportDto } from './types'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatMoney(amount: number): string {
  const rounded = Math.round(amount)
  const sign = rounded < 0 ? '-' : ''
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${digits}đ`
}

export function formatDateVn(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-')
  if (!y || !m || !d) return isoDate
  return `${d}/${m}/${y}`
}

export function getDefaultDateRange(now: Date = new Date()): { fromDate: string; toDate: string } {
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  const toY = vnTime.getUTCFullYear()
  const toM = pad2(vnTime.getUTCMonth() + 1)
  const toD = pad2(vnTime.getUTCDate())

  const fromDt = new Date(Date.UTC(toY, vnTime.getUTCMonth(), vnTime.getUTCDate() - 6))
  const fromDate = `${fromDt.getUTCFullYear()}-${pad2(fromDt.getUTCMonth() + 1)}-${pad2(fromDt.getUTCDate())}`
  return { fromDate, toDate: `${toY}-${toM}-${toD}` }
}

export function sumThreeSources(
  report: Pick<OwnerRevenueReportDto, 'completedBookingRevenue' | 'retainedDepositRevenue' | 'membershipRevenue'>,
): number {
  return report.completedBookingRevenue + report.retainedDepositRevenue + report.membershipRevenue
}
