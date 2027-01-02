import { request } from '../../lib/client';
import type { Tier } from '../../lib/types';

export interface CourtSelectionInput {
  courtId: number;
  slotHours: number[];
}

export interface ValidateBookingPayload {
  playDate: string;
  items: CourtSelectionInput[];
}

export interface BookingQuoteItemDto {
  courtId: number;
  startTime: string;
  endTime: string;
  subtotal: number;
}

export interface BookingQuoteDto {
  playDate: string;
  appliedTier: Tier;
  totalAmount: number;
  depositAmount: number;
  items: BookingQuoteItemDto[];
}

export interface CourtSelectionGroup {
  courtId: number;
  courtName: string;
  hours: number[];
  subtotal: number;
  peakHours: number;
  isContiguous: boolean;
}

/** Gom các ô đã chọn theo từng sân, sắp tăng dần theo sân và giờ, kiểm tra dải giờ liên tiếp (BR-002). */
export function groupSelectedByCourt(
  selected: { courtId: number; courtName: string; hour: number; price: number; isPeak?: boolean }[],
): CourtSelectionGroup[] {
  const byCourt = new Map<number, { courtName: string; slots: typeof selected }>();
  for (const s of selected) {
    const existing = byCourt.get(s.courtId);
    if (existing) existing.slots.push(s);
    else byCourt.set(s.courtId, { courtName: s.courtName, slots: [s] });
  }

  return Array.from(byCourt.entries())
    .sort(([a], [b]) => a - b)
    .map(([courtId, { courtName, slots }]) => {
      const sorted = [...slots].sort((a, b) => a.hour - b.hour);
      const hours = sorted.map((s) => s.hour);
      const isContiguous = hours.every((h, idx) => h === hours[0] + idx);
      const subtotal = sorted.reduce((sum, s) => sum + s.price, 0);
      const peakHours = sorted.filter((s) => s.isPeak).length;
      return { courtId, courtName, hours, subtotal, peakHours, isContiguous };
    });
}

/** Tính tiền đặt cọc 20% từng sân rồi cộng lại đúng công thức Domain (BR-007). */
export function computeDepositTotal(groups: CourtSelectionGroup[]): number {
  return groups.reduce((sum, g) => sum + Math.round(g.subtotal * 0.2), 0);
}

const DRAFT_STORAGE_KEY = 'sporthub.booking_draft.v1';

export interface BookingDraft {
  date: string;
  payInFull: boolean;
  slots: { courtId: number; courtName: string; date: string; hour: number; price: number; isPeak?: boolean }[];
}

export function saveBookingDraft(draft: BookingDraft): void {
  try {
    sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Bỏ qua khi trình duyệt chặn sessionStorage
  }
}

export function loadBookingDraft(): BookingDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BookingDraft>;
    if (typeof parsed.date === 'string' && Array.isArray(parsed.slots)) {
      return {
        date: parsed.date,
        payInFull: Boolean(parsed.payInFull),
        slots: parsed.slots,
      };
    }
  } catch {
    // Bỏ qua JSON hỏng
  }
  return null;
}

export function clearBookingDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Bỏ qua
  }
}

export const onlineBookingApi = {
  /** Kiểm tra đơn đang chọn trước khi mở QR (POST /api/bookings/validate). */
  validate: (payload: ValidateBookingPayload) =>
    request<BookingQuoteDto>('/bookings/validate', {
      method: 'POST',
      json: payload,
    }),
};
