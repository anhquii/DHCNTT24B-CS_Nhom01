import { apiFetch } from '../../lib/apiClient'
import type { CourtDto, PriceRuleDto, ScheduleDto, SlotStatus, Tier } from './types'

interface BackendPricingDto {
  openHour: number
  closeHour: number
  peakStartHour: number
  peakEndHour: number
  normalPriceFree: number
  peakPriceFree: number
  normalPricePro: number
  peakPricePro: number
}

interface BackendScheduleSlotDto {
  slotHour: number
  label: string
  status: SlotStatus
  isPeak: boolean
  unitPrice: number
  regularPrice: number
  proPrice: number
}

interface BackendCourtScheduleDto {
  courtId: number
  courtNumber: number
  courtName: string
  slots: BackendScheduleSlotDto[]
}

interface BackendScheduleResponseDto {
  playDate: string
  appliedTier: 'FREE' | 'PRO'
  pricing: BackendPricingDto
  courts: BackendCourtScheduleDto[]
}

function mapPricingToRules(p: BackendPricingDto): PriceRuleDto[] {
  const rules: PriceRuleDto[] = []
  let id = 1
  if (p.openHour < p.peakStartHour) {
    rules.push({
      id: id++,
      name: 'Giờ thường (Sáng - Chiều)',
      startHour: p.openHour,
      endHour: p.peakStartHour,
      isPeak: false,
      regularPrice: p.normalPriceFree,
      proPrice: p.normalPricePro,
    })
  }
  rules.push({
    id: id++,
    name: 'Giờ cao điểm',
    startHour: p.peakStartHour,
    endHour: p.peakEndHour,
    isPeak: true,
    regularPrice: p.peakPriceFree,
    proPrice: p.peakPricePro,
  })
  if (p.peakEndHour < p.closeHour) {
    rules.push({
      id: id++,
      name: 'Giờ thường (Tối muộn)',
      startHour: p.peakEndHour,
      endHour: p.closeHour,
      isPeak: false,
      regularPrice: p.normalPriceFree,
      proPrice: p.normalPricePro,
    })
  }
  return rules
}

export const scheduleApi = {
  courts(): Promise<CourtDto[]> {
    return apiFetch<CourtDto[]>('/api/courts')
  },

  async priceRules(): Promise<PriceRuleDto[]> {
    const pricing = await apiFetch<BackendPricingDto>('/api/pricing')
    return mapPricingToRules(pricing)
  },

  async schedule(date: string, tier?: Tier): Promise<ScheduleDto> {
    const params = new URLSearchParams({ date })
    const raw = await apiFetch<BackendScheduleResponseDto>(`/api/schedule?${params.toString()}`)
    const effectiveTier: Tier = tier ?? (raw.appliedTier === 'PRO' ? 'PRO' : 'REGULAR')

    return {
      date: raw.playDate,
      tier: effectiveTier,
      openHour: raw.pricing.openHour,
      closeHour: raw.pricing.closeHour,
      courts: raw.courts.map((c) => ({
        courtId: c.courtId,
        courtName: c.courtName,
        slots: c.slots.map((s) => ({
          hour: s.slotHour,
          label: s.label,
          status: s.status,
          isPeak: s.isPeak,
          price: effectiveTier === 'PRO' ? s.proPrice : s.regularPrice,
        })),
      })),
    }
  },
}
