import { ApiError, request, tokenStore } from './client';
import { standaloneMock } from './standaloneMock';
import type {
  AuthResponse, BookingOrderDetailDto, BookingOrderSummaryDto, CancelResultDto, CourtDto, LoginRequest,
  MembershipOrderDto, MembershipPlanDto, MembershipStatusDto, OwnerRevenueReportDto, PriceRuleDto, RefundPreviewDto, RegisterRequest,
  ScheduleDto, SystemPricingConfigDto, Tier, UpdateCourtRequest, UpdatePriceRuleRequest, UserDto,
} from './types';

// In Vite development, use local mock data by default so the customer UI can
// be built and previewed without starting the backend. Set VITE_STANDALONE=false
// in .env.local when backend integration needs to be exercised locally.
const useStandalone =
  import.meta.env.VITE_STANDALONE === 'true' ||
  (import.meta.env.VITE_STANDALONE !== 'false' && import.meta.env.DEV);

function isBackendOffline(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.status === 0 || err.code === 'BACKEND_OFFLINE') return true;
  if (err.status >= 500 && !err.code.startsWith('E-SportHub')) return true;
  return false;
}

async function withStandalone<T>(remote: () => Promise<T>, local: () => T): Promise<T> {
  if (useStandalone) return local();

  // Nếu người dùng đang đăng nhập bằng phiên Standalone thì xử lý trực tiếp tại Frontend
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

export const authApi = {
  register: (body: RegisterRequest) =>
    withStandalone(
      () => request<AuthResponse>('/auth/register', { method: 'POST', json: body }),
      () => standaloneMock.register(body)
    ),
  login: (body: LoginRequest) =>
    withStandalone(
      () => request<AuthResponse>('/auth/login', { method: 'POST', json: body }),
      () => standaloneMock.login(body)
    ),
  me: () =>
    withStandalone(
      () => request<UserDto>('/auth/me'),
      () => standaloneMock.me()
    ),
};

export const scheduleApi = {
  courts: () =>
    withStandalone(
      () => request<CourtDto[]>('/courts'),
      () => standaloneMock.courts()
    ),
  priceRules: () =>
    withStandalone(
      () => request<PriceRuleDto[]>('/price-rules'),
      () => standaloneMock.priceRules()
    ),
  schedule: (date: string, tier?: Tier) =>
    withStandalone(
      () => request<ScheduleDto>(`/schedule?date=${date}${tier ? `&tier=${tier}` : ''}`),
      () => standaloneMock.schedule(date, tier)
    ),
};

export const membershipApi = {
  plans: () =>
    withStandalone(
      () => request<MembershipPlanDto[]>('/memberships/plans'),
      () => standaloneMock.plans()
    ),
  myStatus: () =>
    withStandalone(
      () => request<MembershipStatusDto>('/memberships/me'),
      () => standaloneMock.myMembershipStatus()
    ),
  myOrders: () =>
    withStandalone(
      () => request<MembershipOrderDto[]>('/memberships/orders'),
      () => standaloneMock.myMembershipOrders()
    ),
  createOrder: (planCode: string) =>
    withStandalone(
      () => request<MembershipOrderDto>('/memberships/orders', { method: 'POST', json: { planCode } }),
      () => standaloneMock.createMembershipOrder(planCode)
    ),
  getOrder: (id: string) =>
    withStandalone(
      () => request<MembershipOrderDto>(`/memberships/orders/${id}`),
      () => standaloneMock.getMembershipOrder(id)
    ),
  confirm: (id: string) =>
    withStandalone(
      () => request<MembershipOrderDto>(`/memberships/orders/${id}/confirm`, { method: 'POST' }),
      () => standaloneMock.confirmMembershipOrder(id)
    ),
};

export type BookingFilter = 'all' | 'upcoming' | 'history';

export const bookingApi = {
  list: (filter: BookingFilter = 'all') =>
    withStandalone(
      () => request<BookingOrderSummaryDto[]>(`/my/bookings?filter=${filter}`),
      () => standaloneMock.listBookings(filter)
    ),
  detail: (id: string) =>
    withStandalone(
      () => request<BookingOrderDetailDto>(`/my/bookings/${id}`),
      () => standaloneMock.bookingDetail(id)
    ),
  preview: (id: string, itemId?: string) =>
    withStandalone(
      () => request<RefundPreviewDto>(`/my/bookings/${id}/cancel-preview${itemId ? `?itemId=${itemId}` : ''}`),
      () => standaloneMock.previewCancel(id, itemId)
    ),
  cancelItem: (id: string, itemId: string, reason?: string) =>
    withStandalone(
      () => request<CancelResultDto>(`/my/bookings/${id}/items/${itemId}/cancel`, { method: 'POST', json: { reason } }),
      () => standaloneMock.cancelBooking(id, itemId)
    ),
  cancelOrder: (id: string, reason?: string) =>
    withStandalone(
      () => request<CancelResultDto>(`/my/bookings/${id}/cancel`, { method: 'POST', json: { reason } }),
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
      () => request<PriceRuleDto[]>('/owner/price-rules', { method: 'PUT', json: { rules } }),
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
