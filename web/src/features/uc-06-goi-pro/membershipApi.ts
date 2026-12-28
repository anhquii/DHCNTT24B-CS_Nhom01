import { ApiError, request } from '../../lib/client';
import type { BackendPricingDto } from '../../lib/mappers';
import type { MembershipOrderDto, MembershipPlanDto, MembershipStatusDto } from '../../lib/types';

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

const sessionProOrders = new Map<string, MembershipOrderDto>();

interface BackendPricingDto {
  normalPricePro: number
  peakPricePro: number
  proPlanPrice: number
  proDurationDays: number
}

interface BackendProStatusDto {
  currentTier: string
  proExpiresAt: string | null
  proPlanPrice: number
  proDurationDays: number
  normalPricePro: number
  peakPricePro: number
}

interface BackendProQrDto {
  qrReference: string
  amount: number
  durationDays: number
  qrPayload: string
  createdAt: string
}

interface BackendProReceiptDto {
  membershipOrderId: string
  transactionId: string
  amountPaid: number
  qrReference: string
  previousExpiresAt: string | null
  newExpiresAt: string
}

// Lưu tạm danh sách đơn Gói Pro vừa tạo trong phiên để đồng bộ với luồng QR của Backend (/api/membership/pro/*)
const sessionProOrders = new Map<string, MembershipOrderDto>()

export const membershipApi = {
  plans: async (): Promise<MembershipPlanDto[]> =>
    mapPricingToPlans(await request<BackendPricingDto>('/pricing')),

  myStatus: async (): Promise<MembershipStatusDto> => {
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
    };
  },

  myOrders: async (): Promise<MembershipOrderDto[]> => Array.from(sessionProOrders.values()),

  createOrder: async (_planCode: string): Promise<MembershipOrderDto> => {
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

  getOrder: async (id: string): Promise<MembershipOrderDto> => {
    const cached = sessionProOrders.get(id);
    if (cached) return cached;
    throw new ApiError(404, 'E-SportHub-404', 'Không tìm thấy đơn Gói Pro.');
  },

  confirm: async (id: string): Promise<MembershipOrderDto> => {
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
};
