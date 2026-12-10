// ===== Kiểu dữ liệu khớp với API backend (SportHub.Application.Dtos) =====

export type Role = 'CUSTOMER' | 'OWNER';
export type Tier = 'REGULAR' | 'PRO';
export type SlotStatus = 'AVAILABLE' | 'HELD' | 'BOOKED' | 'PAST';
export type BookingStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'PARTIALLY_CANCELLED' | 'CANCELLED' | 'COMPLETED';
export type BookingItemStatus = 'ACTIVE' | 'CHECKED_IN' | 'CANCELLED' | 'NO_SHOW';
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED';

export interface UserDto {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  role: Role;
  tier: Tier;
  proExpiresAtUtc: string | null;
}

export interface AuthResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: UserDto;
}

export interface RegisterRequest {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface CourtDto { id: number; name: string; description?: string | null }
export interface PriceRuleDto { id: number; name: string; startHour: number; endHour: number; isPeak: boolean; regularPrice: number; proPrice: number }
export interface SlotDto { hour: number; label: string; status: SlotStatus; price: number; isPeak: boolean }
export interface CourtScheduleDto { courtId: number; courtName: string; slots: SlotDto[] }
export interface ScheduleDto { date: string; tier: Tier; openHour: number; closeHour: number; courts: CourtScheduleDto[] }

export interface MembershipPlanDto { id: number; code: string; name: string; price: number; durationDays: number; benefits: string[] }
export interface MembershipStatusDto { tier: Tier; isPro: boolean; proExpiresAtUtc: string | null; remainingDays: number }
export interface MembershipOrderDto {
  id: string; code: string; planName: string; amount: number; status: PaymentStatus;
  qrContent: string | null; createdAtUtc: string; expiresAtUtc: string;
  paidAtUtc: string | null; proStartUtc: string | null; proEndUtc: string | null;
}

export interface BookingItemDto {
  id: string; courtId: number; courtName: string; date: string; startHour: number; endHour: number;
  price: number; status: BookingItemStatus; refundAmount: number; cancelledAtUtc: string | null; canCancel: boolean;
}
export interface BookingOrderSummaryDto {
  id: string; code: string; status: BookingStatus; totalAmount: number; createdAtUtc: string;
  firstDate: string | null; courtCount: number; slotCount: number;
}
export interface BookingOrderDetailDto {
  id: string; code: string; status: BookingStatus; totalAmount: number; paidAmount: number; refundedAmount: number;
  checkInCode: string | null; checkInQrContent: string | null; createdAtUtc: string; paidAtUtc: string | null;
  items: BookingItemDto[];
}
export interface RefundPreviewDto {
  allowed: boolean; paidAmount: number; refundAmount: number; retainedAmount: number;
  refundPercent: number; message: string; errorCode: string | null;
}
export interface CancelResultDto { order: BookingOrderDetailDto; refund: RefundPreviewDto }

export interface ErrorResponse { code: string; message: string; errors?: Record<string, string[]> }
