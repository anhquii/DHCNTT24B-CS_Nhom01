import { request } from '../../lib/client';
import { mapPricingToRules, type BackendPricingDto } from '../../lib/mappers';
import type {
  CourtDto,
  PriceRuleDto,
  SystemPricingConfigDto,
  UpdateCourtRequest,
  UpdatePriceRuleRequest,
} from '../../lib/types';

export const ownerConfigApi = {
  courts: () => request<CourtDto[]>('/owner/courts'),

  updateCourt: (id: number, body: UpdateCourtRequest) =>
    request<CourtDto>(`/owner/courts/${id}`, { method: 'PUT', json: body }),

  updatePriceRules: async (_rules: UpdatePriceRuleRequest[]): Promise<PriceRuleDto[]> => {
    const cfg = await request<BackendPricingDto>('/owner/pricing-config');
    return mapPricingToRules(cfg);
  },

  pricingConfig: () => request<SystemPricingConfigDto>('/owner/pricing-config'),

  updatePricingConfig: (config: SystemPricingConfigDto) =>
    request<SystemPricingConfigDto>('/owner/pricing-config', { method: 'PUT', json: config }),

  startMaintenance: () =>
    request<SystemPricingConfigDto>('/owner/maintenance/start', { method: 'POST' }),

  endMaintenance: () =>
    request<SystemPricingConfigDto>('/owner/maintenance/end', { method: 'POST' }),
};
