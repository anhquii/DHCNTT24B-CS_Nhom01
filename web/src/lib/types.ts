// ===== Kiểu dữ liệu khớp với SRS (02-SRS-SportHub-Dac-Ta-Logic.md) =====

export type Role = 'CUSTOMER' | 'OWNER';
export type Tier = 'FREE' | 'PRO';

/** 04 màu ô giờ (BR-007): Xám (PAST), Trắng (AVAILABLE), Vàng (selected cục bộ), Đỏ (BOOKED). Không có trạng thái HELD. */
export type SlotStatus = 'AVAILABLE' | 'BOOKED' | 'PAST';

/** Dòng phụ trong ô Đỏ ở màn Điều phối của Chủ sân (file 05 mục 3). */
export type DispatchSubStatus = 'WAITING_CHECKIN' | 'CHECKED_IN' | 'UNPAID' | 'COMPLETED';

/** Thông tin hạng mục đang giữ ô Đỏ trên lưới Chủ sân (UC-09). */
export interface OwnerSlotBookingDto {
  orderId: string;
  itemId: string;
  customerName: string | null;
  checkInCode: string;
  itemStatus: BookingItemStatus;
  startTime: string;
  endTime: string;
  remainingAmount: number;
  paidAmount: number;
}

/** 06 trạng thái chuẩn của Hạng mục và Đơn (dẫn xuất theo BR-012). */
export type BookingItemStatus =
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED_BY_USER'
  | 'CANCELLED_BY_OWNER'
  | 'NO_SHOW_CANCELLED';

export type BookingStatus = BookingItemStatus;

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

export interface CourtDto {
  id: number;
  name: string;
  description?: string | null;
  isActive?: boolean;
}

export interface PriceRuleDto {
  id: number;
  name: string;
  startHour: number;
  endHour: number;
  isPeak: boolean;
  regularPrice: number;
  proPrice: number;
}

/** Cấu hình hệ thống chuẩn theo thực thể SystemPricingConfig (FR-009). */
export interface SystemPricingConfigDto {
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
  isUnderMaintenance?: boolean;
}

export interface UpdateCourtRequest {
  name: string;
  description: string;
  isActive: boolean;
}

export interface UpdatePriceRuleRequest {
  id: number;
  name: string;
  startHour: number;
  endHour: number;
  isPeak: boolean;
  regularPrice: number;
  proPrice: number;
}

export interface DailyRevenuePointDto {
  date: string;
  bookingRevenue: number;
  retainedDepositRevenue: number;
  membershipRevenue: number;
  refundAmount: number;
  netRevenue: number;
  bookedHours: number;
}

export interface CourtRevenueBreakdownDto {
  courtId: number;
  courtName: string;
  bookedHours: number;
  occupancyPercent: number;
  grossRevenue: number;
  refundAmount: number;
  netRevenue: number;
}

/** Báo cáo thống kê chuẩn 03 nguồn doanh thu theo FR-014 & BRQ-010. */
export interface OwnerRevenueReportDto {
  fromDate: string;
  toDate: string;
  /** Nguồn 1: Doanh thu ca chơi hoàn tất (Σ ItemPaidAmount của COMPLETED) */
  completedBookingRevenue: number;
  /** Nguồn 2: Tiền cọc giữ lại từ hủy / quá hạn (Σ (ItemPaidAmount - RefundedAmount) của CANCELLED_BY_USER, NO_SHOW_CANCELLED) */
  retainedDepositRevenue: number;
  /** Nguồn 3: Doanh thu phí Gói Pro (Σ MembershipOrder.AmountPaid) */
  membershipRevenue: number;
  grossBookingRevenue: number;
  totalRefundAmount: number;
  netRevenue: number;
  totalOrders: number;
  completedItems: number;
  cancelledItems: number;
  noShowItems: number;
  cancelledOrders: number;
  totalBookedHours: number;
  dailySeries: DailyRevenuePointDto[];
  courtBreakdown: CourtRevenueBreakdownDto[];
}

export interface SlotDto {
  hour: number;
  label: string;
  status: SlotStatus;
  price: number;
  isPeak: boolean;
  /** True nếu khung giờ đang diễn ra (SlotStartTime <= Now < SlotStartTime + 1h) — Chủ sân đặt được theo D-01. */
  isOngoing?: boolean;
  /** Dòng phụ hiển thị trên ô Đỏ ở màn Điều phối Chủ sân (file 05 mục 3). */
  dispatchSubStatus?: DispatchSubStatus;
  /** Chi tiết hạng mục khi role="OWNER" và ô đã đặt. */
  ownerBooking?: OwnerSlotBookingDto;
}

export interface CourtScheduleDto {
  courtId: number;
  courtNumber?: number;
  courtName: string;
  slots: SlotDto[];
}

export interface ScheduleDto {
  date: string;
  tier: Tier;
  openHour: number;
  closeHour: number;
  peakStartHour?: number;
  peakEndHour?: number;
  normalPrice?: number;
  peakPrice?: number;
  courts: CourtScheduleDto[];
}

export interface MembershipPlanDto {
  id: number;
  code: string;
  name: string;
  price: number;
  durationDays: number;
  benefits: string[];
}

export interface MembershipStatusDto {
  tier: Tier;
  isPro: boolean;
  proExpiresAtUtc: string | null;
  remainingDays: number;
}

export interface MembershipOrderDto {
  id: string;
  code: string;
  planName: string;
  amount: number;
  status: PaymentStatus;
  qrContent: string | null;
  vietQrUrl?: string | null;
  paymentMode?: string;
  createdAtUtc: string;
  expiresAtUtc: string;
  paidAtUtc: string | null;
  proStartUtc: string | null;
  proEndUtc: string | null;
}

export interface BookingItemDto {
  id: string;
  courtId: number;
  courtName: string;
  date: string;
  startHour: number;
  endHour: number;
  price: number;
  paidAmount: number;
  status: BookingItemStatus;
  refundAmount: number;
  cancelledAtUtc: string | null;
  canCancel: boolean;
}

export interface BookingOrderSummaryDto {
  id: string;
  code: string;
  status: BookingStatus;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  createdAtUtc: string;
  firstDate: string | null;
  courtCount: number;
  slotCount: number;
}

export interface BookingOrderDetailDto {
  id: string;
  code: string;
  status: BookingStatus;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  checkInCode: string | null;
  checkInQrContent: string | null;
  createdAtUtc: string;
  paidAtUtc: string | null;
  items: BookingItemDto[];
}

export interface RefundPreviewDto {
  allowed: boolean;
  paidAmount: number;
  refundAmount: number;
  retainedAmount: number;
  refundPercent: number;
  message: string;
  errorCode: string | null;
}

export interface CancelResultDto {
  order: BookingOrderDetailDto;
  refund: RefundPreviewDto;
}

export interface ErrorResponse {
  code: string;
  message: string;
  errors?: Record<string, string[]>;
}
