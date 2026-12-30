import { request } from '../../lib/client';
import { parseIsoInstant } from '../../lib/format';
import type {
  BookingItemStatus,
  CourtScheduleDto,
  DispatchSubStatus,
  OwnerSlotBookingDto,
  ScheduleDto,
  SlotDto,
  Tier,
} from '../../lib/types';
import type { BackendPricingDto } from '../../lib/mappers';
import type { CourtSelectionInput } from '../uc-04-dat-san/onlineBookingApi';

export interface OwnerBookingApiDto {
  orderId: string;
  itemId: string;
  customerName: string | null;
  checkInCode: string;
  itemStatus: BookingItemStatus;
  startTime: string;
  endTime: string;
  remainingAmount: number;
  paidAmount?: number;
}

export interface OwnerSlotApiDto {
  slotHour: number;
  status: 'PAST' | 'ONGOING' | 'AVAILABLE' | 'BOOKED';
  booking: OwnerBookingApiDto | null;
}

export interface OwnerCourtApiDto {
  courtId: number;
  courtNumber: number;
  name: string;
  slots: OwnerSlotApiDto[];
}

export interface OwnerScheduleGridDto {
  playDate: string;
  courts: OwnerCourtApiDto[];
}

export interface WalkInBookingPayload {
  walkInName?: string | null;
  walkInPhone?: string | null;
  playDate: string;
  items: CourtSelectionInput[];
  payInFull: boolean;
}

export interface WalkInReceiptItemDto {
  itemId: string;
  courtId: number;
  startTime: string;
  endTime: string;
  subtotal: number;
  itemStatus: BookingItemStatus;
}

export interface WalkInReceiptDto {
  orderId: string;
  checkInCode: string;
  qrPayload: string;
  appliedTier: Tier;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  items: WalkInReceiptItemDto[];
}

export interface CheckInItemDto {
  itemId: string;
  courtId: number;
  startTime: string;
  endTime: string;
  remainingAmount: number;
  itemStatus: BookingItemStatus;
}

export interface CheckInResultDto {
  orderId: string;
  checkInCode: string;
  remainingAmount: number;
  items: CheckInItemDto[];
}

export interface SettlementReceiptDto {
  orderId: string;
  itemId: string;
  collectedAmount: number;
  itemStatus: BookingItemStatus;
  orderRemainingAmount: number;
}

export interface OwnerCancelReceiptDto {
  orderId: string;
  itemId: string;
  refundedAmount: number;
  orderRemainingAmount: number;
  orderStatus: BookingItemStatus;
  isCodeActive: boolean;
}

export function deriveDispatchSubStatus(booking: OwnerBookingApiDto, nowMs: number = Date.now()): DispatchSubStatus {
  if (booking.itemStatus === 'COMPLETED') return 'COMPLETED';
  if (booking.itemStatus === 'CONFIRMED') return 'WAITING_CHECKIN';
  const ended = nowMs >= parseIsoInstant(booking.endTime).getTime();
  if (booking.remainingAmount > 0 && (booking.itemStatus === 'CHECKED_IN' || ended)) {
    return 'UNPAID';
  }
  return 'CHECKED_IN';
}

export function mapOwnerGridToSchedule(
  grid: OwnerScheduleGridDto,
  pricing: BackendPricingDto,
  nowMs: number = Date.now(),
): ScheduleDto {
  const courts: CourtScheduleDto[] = grid.courts.map((court) => {
    const slots: SlotDto[] = court.slots.map((slot) => {
      const isPeak = slot.slotHour >= pricing.peakStartHour && slot.slotHour < pricing.peakEndHour;
      const regularPrice = isPeak ? pricing.peakPriceFree : pricing.normalPriceFree;
      const label = `${String(slot.slotHour).padStart(2, '0')}:00 – ${String(slot.slotHour + 1).padStart(2, '0')}:00`;

      if (slot.status === 'BOOKED' && slot.booking) {
        const ownerBooking: OwnerSlotBookingDto = {
          orderId: slot.booking.orderId,
          itemId: slot.booking.itemId,
          customerName: slot.booking.customerName,
          checkInCode: slot.booking.checkInCode,
          itemStatus: slot.booking.itemStatus,
          startTime: slot.booking.startTime,
          endTime: slot.booking.endTime,
          remainingAmount: slot.booking.remainingAmount,
          paidAmount: slot.booking.paidAmount ?? 0,
        };
        return {
          hour: slot.slotHour,
          label,
          status: 'BOOKED',
          price: regularPrice,
          isPeak,
          dispatchSubStatus: deriveDispatchSubStatus(slot.booking, nowMs),
          ownerBooking,
        };
      }

      if (slot.status === 'ONGOING') {
        return {
          hour: slot.slotHour,
          label,
          status: 'PAST',
          isOngoing: true,
          price: regularPrice,
          isPeak,
        };
      }

      return {
        hour: slot.slotHour,
        label,
        status: slot.status === 'AVAILABLE' ? 'AVAILABLE' : 'PAST',
        price: regularPrice,
        isPeak,
      };
    });

    return {
      courtId: court.courtId,
      courtNumber: court.courtNumber,
      courtName: court.name,
      slots,
    };
  });

  return {
    date: grid.playDate,
    tier: 'FREE',
    openHour: pricing.openHour,
    closeHour: pricing.closeHour,
    peakStartHour: pricing.peakStartHour,
    peakEndHour: pricing.peakEndHour,
    normalPrice: pricing.normalPriceFree,
    peakPrice: pricing.peakPriceFree,
    courts,
  };
}

/** Rút danh sách các hạng mục (BookingCourtItem) duy nhất đang hiện diện trên lưới ngày của Chủ sân. */
export interface DispatchCourtItemSummary extends OwnerSlotBookingDto {
  courtId: number;
  courtName: string;
  slotHours: number[];
  subStatus: DispatchSubStatus;
}

export function extractUniqueBookedItems(
  schedule: ScheduleDto,
  nowMs: number = Date.now(),
): DispatchCourtItemSummary[] {
  const byItem = new Map<string, DispatchCourtItemSummary>();
  for (const court of schedule.courts) {
    for (const slot of court.slots) {
      if (slot.status !== 'BOOKED' || !slot.ownerBooking) continue;
      const b = slot.ownerBooking;
      const existing = byItem.get(b.itemId);
      if (existing) {
        existing.slotHours.push(slot.hour);
      } else {
        byItem.set(b.itemId, {
          ...b,
          courtId: court.courtId,
          courtName: court.courtName,
          slotHours: [slot.hour],
          subStatus: deriveDispatchSubStatus(b, nowMs),
        });
      }
    }
  }
  for (const item of byItem.values()) {
    item.slotHours.sort((a, b) => a - b);
  }
  return Array.from(byItem.values());
}

export const ownerDispatchApi = {
  /** UC-09: Lấy lưới điều phối 06 sân × 14 khung giờ của một ngày. */
  getSchedule: (date?: string) =>
    request<OwnerScheduleGridDto>(
      date ? `/owner/schedule?date=${encodeURIComponent(date)}` : '/owner/schedule',
    ),

  /** Lấy bảng giá hiện hành để tính tạm tiền đặt tại quầy theo gói Thường / Pro. */
  getPricing: () => request<BackendPricingDto>('/pricing'),

  /** UC-10: Đặt sân tại quầy cho khách vãng lai (thu cọc 20% hoặc thu đủ 100%, đặt được ô đang diễn ra D-01). */
  createWalkIn: (payload: WalkInBookingPayload) =>
    request<WalkInReceiptDto>('/owner/walk-in-bookings', {
      method: 'POST',
      json: payload,
    }),

  /** UC-11: Xem trước các hạng mục đủ điều kiện Check-in (±15 phút quanh giờ bắt đầu) bằng Mã 6 số hoặc chuỗi QR. */
  previewCheckIn: (codeOrQr: string) =>
    request<CheckInResultDto>(`/owner/check-in/${encodeURIComponent(codeOrQr.trim())}`),

  /** UC-11: Xác nhận Check-in đồng loạt các hạng mục hợp lệ của đơn. */
  confirmCheckIn: (codeOrQr: string) =>
    request<CheckInResultDto>(`/owner/check-in/${encodeURIComponent(codeOrQr.trim())}`, {
      method: 'POST',
    }),

  /** UC-12: Thu phần tiền còn lại tại quầy (thu sau giờ kết thúc sẽ đóng ca COMPLETED ngay). */
  settleItem: (itemId: string) =>
    request<SettlementReceiptDto>(`/owner/items/${encodeURIComponent(itemId)}/settle`, {
      method: 'POST',
    }),

  /** UC-13: Chủ sân hủy hạng mục trước giờ bắt đầu (Now < StartTime), hoàn 100% số tiền đã trả (D-02). */
  cancelItem: (itemId: string) =>
    request<OwnerCancelReceiptDto>(`/owner/items/${encodeURIComponent(itemId)}/cancel`, {
      method: 'POST',
    }),
};
