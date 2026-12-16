import { apiFetch } from '../../lib/apiClient'
import type { OwnerRevenueReportDto } from './types'

export const revenueApi = {
  report(fromDate: string, toDate: string): Promise<OwnerRevenueReportDto> {
    const params = new URLSearchParams({ from: fromDate, to: toDate })
    return apiFetch<OwnerRevenueReportDto>(`/api/owner/revenue?${params.toString()}`)
  },
}
