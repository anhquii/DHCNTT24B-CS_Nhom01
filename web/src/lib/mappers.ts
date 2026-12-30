import { request } from './client';
import type { CourtDto, PriceRuleDto, Role, ScheduleDto, SlotStatus, Tier, UserDto } from './types';

export interface BackendAuthUserDto {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  tier: string;
  proExpiresAt: string | null;
}

export interface BackendPricingDto {
  openHour: number;
  closeHour: number;
  peakStartHour: number;
  peakEndHour: number;
  normalPriceFree: number;
  peakPriceFree: number;
  normalPricePro: number;
  peakPricePro: number;
  proPlanPrice: number;
  proDurationDays: number;
}

interface BackendScheduleSlotDto {
  slotHour: number;
  label: string;
  status: SlotStatus;
  isPeak: boolean;
  unitPrice: number;
  regularPrice: number;
  proPrice: number;
}

interface BackendCourtScheduleDto {
  courtId: number;
  courtNumber: number;
  courtName: string;
  slots: BackendScheduleSlotDto[];
}

interface BackendScheduleResponse {
  playDate: string;
  appliedTier: string;
  pricing: BackendPricingDto;
  courts: BackendCourtScheduleDto[];
}

export function mapTier(raw: string): Tier {
  return raw.toUpperCase() === 'PRO' ? 'PRO' : 'FREE';
}

export function mapRole(raw: string): Role {
  return raw.toUpperCase() === 'OWNER' ? 'OWNER' : 'CUSTOMER';
}

export function mapUser(u: BackendAuthUserDto): UserDto {
  return {
    id: u.id,
    fullName: u.fullName,
    phone: u.phone,
    email: u.email,
    role: mapRole(u.role),
    tier: mapTier(u.tier),
    proExpiresAtUtc: u.proExpiresAt ?? null,
  };
}

export function mapPricingToRules(p: BackendPricingDto): PriceRuleDto[] {
  const rules: PriceRuleDto[] = [];
  let id = 1;
  if (p.openHour < p.peakStartHour) {
    rules.push({
      id: id++,
      name: 'Giờ thường (Sáng - Chiều)',
      startHour: p.openHour,
      endHour: p.peakStartHour,
      isPeak: false,
      regularPrice: p.normalPriceFree,
      proPrice: p.normalPricePro,
    });
  }
  rules.push({
    id: id++,
    name: 'Giờ cao điểm',
    startHour: p.peakStartHour,
    endHour: p.peakEndHour,
    isPeak: true,
    regularPrice: p.peakPriceFree,
    proPrice: p.peakPricePro,
  });
  if (p.peakEndHour < p.closeHour) {
    rules.push({
      id: id++,
      name: 'Giờ thường (Tối muộn)',
      startHour: p.peakEndHour,
      endHour: p.closeHour,
      isPeak: false,
      regularPrice: p.normalPriceFree,
      proPrice: p.normalPricePro,
    });
  }
  return rules;
}

export async function fetchCurrentUser(): Promise<UserDto> {
  return mapUser(await request<BackendAuthUserDto>('/auth/me'));
}

export const sharedScheduleApi = {
  courts: () => request<CourtDto[]>('/courts'),
  priceRules: async () => mapPricingToRules(await request<BackendPricingDto>('/pricing')),
  schedule: async (date: string, tier?: Tier): Promise<ScheduleDto> => {
    const raw = await request<BackendScheduleResponse>(`/schedule?date=${encodeURIComponent(date)}`);
    const effectiveTier: Tier = tier ?? mapTier(raw.appliedTier);
    return {
      date: raw.playDate,
      tier: effectiveTier,
      openHour: raw.pricing.openHour,
      closeHour: raw.pricing.closeHour,
      peakStartHour: raw.pricing.peakStartHour,
      peakEndHour: raw.pricing.peakEndHour,
      normalPrice: effectiveTier === 'PRO' ? raw.pricing.normalPricePro : raw.pricing.normalPriceFree,
      peakPrice: effectiveTier === 'PRO' ? raw.pricing.peakPricePro : raw.pricing.peakPriceFree,
      courts: raw.courts.map((c) => ({
        courtId: c.courtId,
        courtNumber: c.courtNumber,
        courtName: c.courtName,
        slots: c.slots.map((s) => ({
          hour: s.slotHour,
          label: s.label,
          status: s.status,
          isPeak: s.isPeak,
          price: effectiveTier === 'PRO' ? s.proPrice : s.regularPrice,
        })),
      })),
    };
  },
};
