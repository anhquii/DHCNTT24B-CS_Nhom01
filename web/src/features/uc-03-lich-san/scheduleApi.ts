import { apiFetch } from '../../lib/apiClient'
import type { CourtDto, PriceRuleDto, ScheduleDto, Tier } from './types'

export const scheduleApi = {
  courts(): Promise<CourtDto[]> {
    return apiFetch<CourtDto[]>('/api/courts')
  },

  priceRules(): Promise<PriceRuleDto[]> {
    return apiFetch<PriceRuleDto[]>('/api/price-rules')
  },

  schedule(date: string, tier?: Tier): Promise<ScheduleDto> {
    const params = new URLSearchParams({ date })
    if (tier) params.set('tier', tier)
    return apiFetch<ScheduleDto>(`/api/schedule?${params.toString()}`)
  },
}
