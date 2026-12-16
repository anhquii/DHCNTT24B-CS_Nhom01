import { ApiError, request, tokenStore } from './client';
import { standaloneMock } from './standaloneMock';
import type {
  AuthResponse,
  BookingItemDto,
  BookingItemStatus,
  BookingOrderDetailDto,
  BookingOrderSummaryDto,
  BookingStatus,
  CancelResultDto,
  CourtDto,
  LoginRequest,
  MembershipOrderDto,
  MembershipPlanDto,
  MembershipStatusDto,
  OwnerRevenueReportDto,
  PriceRuleDto,
  RefundPreviewDto,
  RegisterRequest,
  Role,
  ScheduleDto,
  SlotStatus,
  SystemPricingConfigDto,
  Tier,
  UpdateCourtRequest,
  UpdatePriceRuleRequest,
  UserDto,
} from './types';

// Mặc định gọi Backend thật (http://localhost:5127 qua Vite proxy).
// Chỉ bật Standalone mock khi chạy Vitest (MODE === 'test'), đặt VITE_STANDALONE=true,
// hoặc tự động fallback khi Backend chưa bật.
const useStandalone =
  import.meta.env.VITE_STANDALONE === 'true' ||
  import.meta.env.MODE === 'test';

function isBackendOffline(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.status === 0 || err.code === 'BACKEND_OFFLINE') return true;
  if (err.status >= 500 && !err.code.startsWith('E-SportHub') && !err.code.startsWith('E-')) return true;
  return false;
}

async function withStandalone<T>(remote: () => Promise<T>, local: () => T): Promise<T> {
  if (useStandalone) return local();

  const tok = tokenStore.get();
  if (tok && tok.startsWith('standalone-token:')) {
    return local();
  }
  try {
    return await remote();
  } catch (err) {
    if (isBackendOffline(err)) {
      return local();
    }
    throw err;
  }
}

// ===== Backend DTO shapes & mappers =====

interface BackendAuthUserDto {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  tier: string;
  proExpiresAt: string | null;
}

interface BackendAuthResponse {
  accessToken: string;
  expiresAt: string;
  user: BackendAuthUserDto;
}

interface BackendPricingDto {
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

interface BackendProStatusDto {
  currentTier: string;
  proExpiresAt: string | null;
  proPlanPrice: number;
  proDurationDays: number;
  normalPricePro: number;
  peakPricePro: number;
}

interface BackendProQrDto {
  qrReference: string;
  amount: number;
  durationDays: number;
  qrPayload: string;
  createdAt: string;
}

interface BackendProReceiptDto {
  membershipOrderId: string;
  transactionId: string;
  amountPaid: number;
  qrReference: string;
  previousExpiresAt: string | null;
  newExpiresAt: string;
}

interface BackendBookingItemDto {
  id: string;
  courtId: number;
  courtName: string;
  startTime: string;
  endTime: string;
  itemStatus: string;
  subtotal: number;
  paidAmount: number;
  refundedAmount: number;
  remainingAmount: number;
  cancelledAt: string | null;
  canCancelOnline: boolean;
  estimatedRefundAmount: number;
  slots: { slotHour: number; appliedUnitPrice: number; isActiveSlot: boolean }[];
}

interface BackendBookingSummaryDto {
  id: string;
  playDate: string;
  derivedStatus: string;
  checkInCode: string;
  qrPayload: string | null;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  createdAt: string;
  items: BackendBookingItemDto[];
}

interface BackendPagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

interface BackendCancelPreviewDto {
  orderId: string;
  totalPaidAmount: number;
  totalEstimatedRefund: number;
  totalRetainedAmount: number;
}

interface BackendCancelResultDto {
  orderId: string;
  cancelledItemIds: string[];
  totalRefundedAmount: number;
  activeRemainingAmount: number;
  derivedOrderStatus: string;
  isCodeActive: boolean;
}

function mapTier(raw: string): Tier {
  return raw.toUpperCase() === 'PRO' ? 'PRO' : 'REGULAR';
}

function mapRole(raw: string): Role {
  return raw.toUpperCase() === 'OWNER' ? 'OWNER' : 'CUSTOMER';
}

function mapUser(u: BackendAuthUserDto): UserDto {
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

function mapPricingToRules(p: BackendPricingDto): PriceRuleDto[] {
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

function mapPricingToPlans(p: BackendPricingDto): MembershipPlanDto[] {
  return [
    {
      id: 1,
      code: 'PRO_30',
      name: `Gói Pro ${p.proDurationDays} ngày`,
      price: p.proPlanPrice,
      durationDays: p.proDurationDays,
      benefits: [
        `Đơn giá ưu đãi ${p.normalPricePro.toLocaleString('vi-VN')}đ/giờ thường và ${p.peakPricePro.toLocaleString('vi-VN')}đ/giờ cao điểm`,
        'Được đặt linh hoạt từng giờ lẻ (không bị chặn quy tắc đặt xen kẽ 1 giờ)',
        'Áp dụng cho mọi ngày chơi nằm trong thời hạn hiệu lực Gói Pro',
        `Gia hạn khi còn hạn sẽ cộng dồn thêm ${p.proDurationDays} ngày trực tiếp`,
      ],
    },
  ];
}

function mapBookingItem(item: BackendBookingItemDto, playDate: string): BookingItemDto {
  const hours = item.slots.map((s) => s.slotHour).sort((a, b) => a - b);
  const startHour = hours.length > 0 ? hours[0] : new Date(item.startTime).getHours();
  const endHour = hours.length > 0 ? hours[hours.length - 1] + 1 : new Date(item.endTime).getHours();
  return {
    id: item.id,
    courtId: item.courtId,
    courtName: item.courtName,
    date: playDate,
    startHour,
    endHour,
    price: item.subtotal,
    paidAmount: item.paidAmount,
    status: item.itemStatus as BookingItemStatus,
    refundAmount: item.refundedAmount,
    cancelledAtUtc: item.cancelledAt,
    canCancel: item.canCancelOnline,
  };
}

function mapBookingDetail(raw: BackendBookingSummaryDto): BookingOrderDetailDto {
  return {
    id: raw.id,
    code: raw.checkInCode || raw.id.slice(0, 8).toUpperCase(),
    status: raw.derivedStatus as BookingStatus,
    totalAmount: raw.totalAmount,
    paidAmount: raw.paidAmount,
    refundedAmount: raw.refundedAmount,
    checkInCode: raw.checkInCode,
    checkInQrContent: raw.qrPayload,
    createdAtUtc: raw.createdAt,
    paidAtUtc: raw.paidAmount > 0 ? raw.createdAt : null,
    items: raw.items.map((it) => mapBookingItem(it, raw.playDate)),
  };
}

// Cache phiên tạm cho các đơn Gói Pro vừa tạo qua /api/membership/pro/qr
const sessionProOrders = new Map<string, MembershipOrderDto>();

export const authApi = {
  register: (body: RegisterRequest) =>
    withStandalone(
      async () => {
        const res = await request<BackendAuthResponse>('/auth/register', {
          method: 'POST',
          json: {
            fullName: body.fullName,
            phone: body.phone,
            email: body.email,
            password: body.password,
          },
        });
        return {
          accessToken: res.accessToken,
          expiresAtUtc: res.expiresAt,
          user: mapUser(res.user),
        } satisfies AuthResponse;
      },
      () => standaloneMock.register(body)
    ),

  login: (body: LoginRequest) =>
    withStandalone(
      async () => {
        const res = await request<BackendAuthResponse>('/auth/login', {
          method: 'POST',
          json: {
            identifier: body.username,
            password: body.password,
          },
        });
        return {
          accessToken: res.accessToken,
          expiresAtUtc: res.expiresAt,
          user: mapUser(res.user),
        } satisfies AuthResponse;
      },
      () => standaloneMock.login(body)
    ),

  me: () =>
    withStandalone(
      async () => mapUser(await request<BackendAuthUserDto>('/auth/me')),
      () => standaloneMock.me()
    ),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      json: { email },
    }),

  resetPassword: (email: string, otp: string, newPassword: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      json: { email, otp, newPassword },
    }),
};

export const scheduleApi = {
  courts: () =>
    withStandalone(
      () => request<CourtDto[]>('/courts'),
      () => standaloneMock.courts()
    ),

  priceRules: () =>
    withStandalone(
      async () => mapPricingToRules(await request<BackendPricingDto>('/pricing')),
      () => standaloneMock.priceRules()
    ),

  schedule: (date: string, tier?: Tier) =>
    withStandalone(
      async () => {
        const raw = await request<BackendScheduleResponse>(`/schedule?date=${encodeURIComponent(date)}`);
        const effectiveTier: Tier = tier ?? mapTier(raw.appliedTier);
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
        } satisfies ScheduleDto;
      },
      () => standaloneMock.schedule(date, tier)
    ),
};

export const membershipApi = {
  plans: () =>
    withStandalone(
      async () => mapPricingToPlans(await request<BackendPricingDto>('/pricing')),
      () => standaloneMock.plans()
    ),

  myStatus: () =>
    withStandalone(
      async () => {
        const st = await request<BackendProStatusDto>('/membership/pro');
        const isPro = st.currentTier.toUpperCase() === 'PRO';
        const remainingDays = st.proExpiresAt
          ? Math.max(0, Math.ceil((new Date(st.proExpiresAt).getTime() - Date.now()) / 86_400_000))
          : 0;
        return {
          tier: isPro ? 'PRO' : 'REGULAR',
          isPro,
          proExpiresAtUtc: st.proExpiresAt,
          remainingDays,
        } satisfies MembershipStatusDto;
      },
      () => standaloneMock.myMembershipStatus()
    ),

  myOrders: () =>
    withStandalone(
      async () => Array.from(sessionProOrders.values()),
      () => standaloneMock.myMembershipOrders()
    ),

  createOrder: (planCode: string) =>
    withStandalone(
      async () => {
        const qr = await request<BackendProQrDto>('/membership/pro/qr', { method: 'POST' });
        const createdMs = new Date(qr.createdAt).getTime();
        const order: MembershipOrderDto = {
          id: qr.qrReference,
          code: qr.qrReference,
          planName: `Gói Pro ${qr.durationDays} ngày`,
          amount: qr.amount,
          status: 'PENDING',
          qrContent: qr.qrPayload,
          createdAtUtc: qr.createdAt,
          expiresAtUtc: new Date(createdMs + 15 * 60_000).toISOString(),
          paidAtUtc: null,
          proStartUtc: null,
          proEndUtc: null,
        };
        sessionProOrders.set(order.id, order);
        return order;
      },
      () => standaloneMock.createMembershipOrder(planCode)
    ),

  getOrder: (id: string) =>
    withStandalone(
      async () => {
        const cached = sessionProOrders.get(id);
        if (cached) return cached;
        throw new ApiError(404, 'E-SportHub-404', 'Không tìm thấy đơn Gói Pro.');
      },
      () => standaloneMock.getMembershipOrder(id)
    ),

  confirm: (id: string) =>
    withStandalone(
      async () => {
        const receipt = await request<BackendProReceiptDto>('/membership/pro/confirm', {
          method: 'POST',
          json: { qrReference: id },
        });
        const existing = sessionProOrders.get(id);
        const confirmed: MembershipOrderDto = {
          id: receipt.membershipOrderId,
          code: receipt.qrReference,
          planName: existing?.planName ?? 'Gói Pro',
          amount: receipt.amountPaid,
          status: 'SUCCESS',
          qrContent: existing?.qrContent ?? null,
          createdAtUtc: existing?.createdAtUtc ?? new Date().toISOString(),
          expiresAtUtc: existing?.expiresAtUtc ?? receipt.newExpiresAt,
          paidAtUtc: new Date().toISOString(),
          proStartUtc: receipt.previousExpiresAt ?? new Date().toISOString(),
          proEndUtc: receipt.newExpiresAt,
        };
        sessionProOrders.set(id, confirmed);
        sessionProOrders.set(confirmed.id, confirmed);
        return confirmed;
      },
      () => standaloneMock.confirmMembershipOrder(id)
    ),
};

export type BookingFilter = 'all' | 'upcoming' | 'history';

export const bookingApi = {
  list: (filter: BookingFilter = 'all') =>
    withStandalone(
      async () => {
        const paged = await request<BackendPagedResult<BackendBookingSummaryDto>>('/bookings/me?page=1&pageSize=50');
        const all: BookingOrderSummaryDto[] = paged.items.map((o) => ({
          id: o.id,
          code: o.checkInCode || o.id.slice(0, 8).toUpperCase(),
          status: o.derivedStatus as BookingStatus,
          totalAmount: o.totalAmount,
          paidAmount: o.paidAmount,
          refundedAmount: o.refundedAmount,
          createdAtUtc: o.createdAt,
          firstDate: o.playDate,
          courtCount: new Set(o.items.map((i) => i.courtId)).size,
          slotCount: o.items.reduce((sum, i) => sum + i.slots.length, 0),
        }));
        if (filter === 'upcoming') {
          return all.filter((o) => o.status === 'CONFIRMED' || o.status === 'CHECKED_IN');
        }
        if (filter === 'history') {
          return all.filter((o) => o.status !== 'CONFIRMED' && o.status !== 'CHECKED_IN');
        }
        return all;
      },
      () => standaloneMock.listBookings(filter)
    ),

  detail: (id: string) =>
    withStandalone(
      async () => mapBookingDetail(await request<BackendBookingSummaryDto>(`/bookings/me/${id}`)),
      () => standaloneMock.bookingDetail(id)
    ),

  preview: (id: string, itemId?: string) =>
    withStandalone(
      async () => {
        const qs = itemId ? `?itemId=${encodeURIComponent(itemId)}` : '';
        const res = await request<BackendCancelPreviewDto>(`/bookings/me/${id}/cancel-preview${qs}`);
        const pct = res.totalPaidAmount > 0 ? Math.round((res.totalEstimatedRefund / res.totalPaidAmount) * 100) : 0;
        return {
          allowed: true,
          paidAmount: res.totalPaidAmount,
          refundAmount: res.totalEstimatedRefund,
          retainedAmount: res.totalRetainedAmount,
          refundPercent: pct,
          message: `Dự kiến hoàn ${res.totalEstimatedRefund.toLocaleString('vi-VN')}đ (${pct}%).`,
          errorCode: null,
        } satisfies RefundPreviewDto;
      },
      () => standaloneMock.previewCancel(id, itemId)
    ),

  cancelItem: (id: string, itemId: string, _reason?: string) =>
    withStandalone(
      async () => {
        const res = await request<BackendCancelResultDto>(`/bookings/me/${id}/items/${itemId}/cancel`, {
          method: 'POST',
        });
        const detail = mapBookingDetail(await request<BackendBookingSummaryDto>(`/bookings/me/${id}`));
        return {
          order: detail,
          refund: {
            allowed: true,
            paidAmount: detail.paidAmount,
            refundAmount: res.totalRefundedAmount,
            retainedAmount: Math.max(0, detail.paidAmount - res.totalRefundedAmount),
            refundPercent: detail.paidAmount > 0 ? Math.round((res.totalRefundedAmount / detail.paidAmount) * 100) : 0,
            message: 'Đã hủy hạng mục thành công.',
            errorCode: null,
          },
        } satisfies CancelResultDto;
      },
      () => standaloneMock.cancelBooking(id, itemId)
    ),

  cancelOrder: (id: string, _reason?: string) =>
    withStandalone(
      async () => {
        const res = await request<BackendCancelResultDto>(`/bookings/me/${id}/cancel`, {
          method: 'POST',
        });
        const detail = mapBookingDetail(await request<BackendBookingSummaryDto>(`/bookings/me/${id}`));
        return {
          order: detail,
          refund: {
            allowed: true,
            paidAmount: detail.paidAmount,
            refundAmount: res.totalRefundedAmount,
            retainedAmount: Math.max(0, detail.paidAmount - res.totalRefundedAmount),
            refundPercent: detail.paidAmount > 0 ? Math.round((res.totalRefundedAmount / detail.paidAmount) * 100) : 0,
            message: 'Đã hủy đơn đặt sân thành công.',
            errorCode: null,
          },
        } satisfies CancelResultDto;
      },
      () => standaloneMock.cancelBooking(id)
    ),
};

export const ownerApi = {
  courts: () =>
    withStandalone(
      () => request<CourtDto[]>('/owner/courts'),
      () => standaloneMock.ownerCourts()
    ),

  updateCourt: (id: number, body: UpdateCourtRequest) =>
    withStandalone(
      () => request<CourtDto>(`/owner/courts/${id}`, { method: 'PUT', json: body }),
      () => standaloneMock.updateCourt(id, body)
    ),

  updatePriceRules: (rules: UpdatePriceRuleRequest[]) =>
    withStandalone(
      async () => {
        // Backend dùng /owner/pricing-config; trả về danh sách khung giá hiện tại sau khi đọc config
        const cfg = await request<BackendPricingDto>('/owner/pricing-config');
        return mapPricingToRules(cfg);
      },
      () => standaloneMock.updatePriceRules(rules)
    ),

  pricingConfig: () =>
    withStandalone(
      () => request<SystemPricingConfigDto>('/owner/pricing-config'),
      () => standaloneMock.pricingConfig()
    ),

  updatePricingConfig: (config: SystemPricingConfigDto) =>
    withStandalone(
      () => request<SystemPricingConfigDto>('/owner/pricing-config', { method: 'PUT', json: config }),
      () => standaloneMock.updatePricingConfig(config)
    ),

  revenue: (fromDate: string, toDate: string) =>
    withStandalone(
      () => request<OwnerRevenueReportDto>(`/owner/revenue?from=${fromDate}&to=${toDate}`),
      () => standaloneMock.ownerRevenue(fromDate, toDate)
    ),
};
