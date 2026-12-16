import { apiFetch } from '../../lib/apiClient'
import type { CourtDto, SystemPricingConfigDto, UpdateCourtRequest } from './types'

export const ownerConfigApi = {
  courts(): Promise<CourtDto[]> {
    return apiFetch<CourtDto[]>('/api/owner/courts')
  },

  updateCourt(id: number, body: UpdateCourtRequest): Promise<CourtDto> {
    return apiFetch<CourtDto>(`/api/owner/courts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },

  pricingConfig(): Promise<SystemPricingConfigDto> {
    return apiFetch<SystemPricingConfigDto>('/api/owner/pricing-config')
  },

  updatePricingConfig(config: SystemPricingConfigDto): Promise<SystemPricingConfigDto> {
    return apiFetch<SystemPricingConfigDto>('/api/owner/pricing-config', {
      method: 'PUT',
      body: JSON.stringify(config),
    })
  },
}
