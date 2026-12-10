import { ApiError, tokenStore } from './client';
import type { BookingFilter } from './services';
import type {
  AuthResponse,
  BookingItemDto,
  BookingOrderDetailDto,
  BookingOrderSummaryDto,
  CancelResultDto,
  CourtDto,
  LoginRequest,
  MembershipOrderDto,
  MembershipPlanDto,
  MembershipStatusDto,
  PriceRuleDto,
  RefundPreviewDto,
  RegisterRequest,
  ScheduleDto,
  SlotStatus,
  Tier,
  UserDto,
} from './types';
import { addDays, pad2, toIsoDate } from '../utils/format';

const STORAGE_KEY = 'sporthub.standalone.v1';
const OPEN_HOUR = 8;
const CLOSE_HOUR = 22;

interface StoredUser extends UserDto {
  password: string;
}

interface StandaloneDb {
  users: StoredUser[];
  orders: (BookingOrderDetailDto & { userId: string })[];
  membershipOrders: (MembershipOrderDto & { userId: string })[];
}

const COURTS: CourtDto[] = [
  { id: 1, name: 'Sân 1', description: 'Dãy A · Đầu dãy · Thảm PVC Victor Pro' },
  { id: 2, name: 'Sân 2', description: 'Dãy A · Trung tâm · Thảm PVC Victor Pro' },
  { id: 3, name: 'Sân 3', description: 'Dãy A · Cuối dãy · Thảm PVC Victor Pro' },
  { id: 4, name: 'Sân 4', description: 'Dãy B · Đầu dãy · Thảm PVC Victor Pro' },
  { id: 5, name: 'Sân 5', description: 'Dãy B · Trung tâm · Thảm PVC Victor Pro' },
  { id: 6, name: 'Sân 6', description: 'Dãy B · Cuối dãy · Thảm PVC Victor Pro' },
];

const PRICE_RULES: PriceRuleDto[] = [
  { id: 1, name: 'Giờ thường', startHour: 8, endHour: 17, isPeak: false, regularPrice: 80_000, proPrice: 64_000 },
  { id: 2, name: 'Giờ cao điểm', startHour: 17, endHour: 22, isPeak: true, regularPrice: 120_000, proPrice: 96_000 },
];

const PLANS: MembershipPlanDto[] = [
  {
    id: 1,
    code: 'PRO_30',
    name: 'Gói Pro 30 ngày',
    price: 199_000,
    durationDays: 30,
    benefits: [
      'Giảm 20% giá thuê sân mọi khung giờ (cả giờ thường và cao điểm)',
      'Được đặt linh hoạt từng giờ lẻ (không bị giới hạn quy tắc xen kẽ 1 giờ)',
      'Ưu tiên giữ chỗ khung giờ cao điểm 17:00 – 22:00',
      'Gia hạn cộng dồn trực tiếp vào số ngày Pro còn lại',
    ],
  },
];

function createInitialDb(): StandaloneDb {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = toIsoDate(now);
  const tomorrow = addDays(today, 1);
  const pastDay = addDays(today, -2);
  const proExp = new Date(now.getTime() + 12 * 86400_000).toISOString();

  const u1: StoredUser = {
    id: 'u-regular-1',
    fullName: 'Nguyễn Văn Khách',
    phone: '0900000001',
    email: 'khach@sporthub.vn',
    role: 'CUSTOMER',
    tier: 'REGULAR',
    proExpiresAtUtc: null,
    password: 'Khach@123',
  };

  const u2: StoredUser = {
    id: 'u-pro-2',
    fullName: 'Trần Thị Bình',
    phone: '0900000002',
    email: 'binh@sporthub.vn',
    role: 'CUSTOMER',
    tier: 'PRO',
    proExpiresAtUtc: proExp,
    password: 'Khach@123',
  };

  const mkItem = (
    id: string,
    courtId: number,
    date: string,
    hour: number,
    price: number,
    status: BookingItemDto['status'] = 'ACTIVE'
  ): BookingItemDto => ({
    id,
    courtId,
    courtName: `Sân ${courtId}`,
    date,
    startHour: hour,
    endHour: hour + 1,
    price,
    status,
    refundAmount: 0,
    cancelledAtUtc: null,
    canCancel: status === 'ACTIVE',
  });

  const orders: (BookingOrderDetailDto & { userId: string })[] = [
    {
      id: 'ord-sh0001',
      userId: u1.id,
      code: 'SH0001',
      status: 'CONFIRMED',
      totalAmount: 360_000,
      paidAmount: 360_000,
      refundedAmount: 0,
      checkInCode: '482913',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0001|482913',
      createdAtUtc: nowIso,
      paidAtUtc: nowIso,
      items: [
        mkItem('itm-1', 1, tomorrow, 18, 120_000),
        mkItem('itm-2', 1, tomorrow, 19, 120_000),
        mkItem('itm-3', 5, today, 19, 120_000),
      ],
    },
    {
      id: 'ord-sh0002',
      userId: u1.id,
      code: 'SH0002',
      status: 'CONFIRMED',
      totalAmount: 120_000,
      paidAmount: 120_000,
      refundedAmount: 0,
      checkInCode: '731590',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0002|731590',
      createdAtUtc: nowIso,
      paidAtUtc: nowIso,
      items: [mkItem('itm-4', 5, today, 17, 120_000)],
    },
    {
      id: 'ord-sh0003',
      userId: u1.id,
      code: 'SH0003',
      status: 'COMPLETED',
      totalAmount: 80_000,
      paidAmount: 80_000,
      refundedAmount: 0,
      checkInCode: '105827',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0003|105827',
      createdAtUtc: new Date(now.getTime() - 3 * 86400_000).toISOString(),
      paidAtUtc: new Date(now.getTime() - 3 * 86400_000).toISOString(),
      items: [mkItem('itm-5', 4, pastDay, 9, 80_000, 'CHECKED_IN')],
    },
    {
      id: 'ord-sh0004',
      userId: u2.id,
      code: 'SH0004',
      status: 'CONFIRMED',
      totalAmount: 192_000,
      paidAmount: 192_000,
      refundedAmount: 0,
      checkInCode: '660218',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0004|660218',
      createdAtUtc: nowIso,
      paidAtUtc: nowIso,
      items: [
        mkItem('itm-6', 2, today, 18, 96_000),
        mkItem('itm-7', 5, tomorrow, 20, 96_000),
      ],
    },
  ];

  return { users: [u1, u2], orders, membershipOrders: [] };
}

function loadDb(): StandaloneDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StandaloneDb;
  } catch {
    // ignore storage errors
  }
  const seeded = createInitialDb();
  saveDb(seeded);
  return seeded;
}

function saveDb(db: StandaloneDb) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage errors
  }
}

function toPublicUser(u: StoredUser): UserDto {
  const isPro = !!u.proExpiresAtUtc && new Date(u.proExpiresAtUtc).getTime() > Date.now();
  return {
    id: u.id,
    fullName: u.fullName,
    phone: u.phone,
    email: u.email,
    role: u.role,
    tier: isPro ? 'PRO' : 'REGULAR',
    proExpiresAtUtc: u.proExpiresAtUtc,
  };
}

function currentStoredUser(db: StandaloneDb): StoredUser | null {
  const token = tokenStore.get();
  if (!token || !token.startsWith('standalone-token:')) return null;
  const userId = token.slice('standalone-token:'.length);
  return db.users.find((u) => u.id === userId) ?? null;
}

function requireUser(db: StandaloneDb): StoredUser {
  const u = currentStoredUser(db);
  if (!u) throw new ApiError(401, 'E-SportHub-401', 'Vui lòng đăng nhập để tiếp tục.');
  return u;
}

function makeAuthResponse(u: StoredUser): AuthResponse {
  return {
    accessToken: `standalone-token:${u.id}`,
    expiresAtUtc: new Date(Date.now() + 7 * 86400_000).toISOString(),
    user: toPublicUser(u),
  };
}

function slotStartMs(dateIso: string, hour: number): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0, 0).getTime();
}

function computeCanCancel(item: BookingItemDto): boolean {
  if (item.status !== 'ACTIVE') return false;
  const diffMin = (slotStartMs(item.date, item.startHour) - Date.now()) / 60_000;
  return diffMin > 30;
}

export const standaloneMock = {
  register(body: RegisterRequest): AuthResponse {
    const db = loadDb();
    if (db.users.some((u) => u.phone === body.phone.trim())) {
      throw new ApiError(409, 'E-SportHub-012', 'Số điện thoại đã được đăng ký.');
    }
    if (db.users.some((u) => u.email.toLowerCase() === body.email.trim().toLowerCase())) {
      throw new ApiError(409, 'E-SportHub-014', 'Địa chỉ Email đã được sử dụng.');
    }
    const created: StoredUser = {
      id: `u-${Date.now()}`,
      fullName: body.fullName.trim(),
      phone: body.phone.trim(),
      email: body.email.trim(),
      role: 'CUSTOMER',
      tier: 'REGULAR',
      proExpiresAtUtc: null,
      password: body.password,
    };
    db.users.push(created);
    saveDb(db);
    return makeAuthResponse(created);
  },

  login(body: LoginRequest): AuthResponse {
    const db = loadDb();
    const key = body.username.trim().toLowerCase();
    const found = db.users.find(
      (u) => (u.phone.toLowerCase() === key || u.email.toLowerCase() === key) && u.password === body.password
    );
    if (!found) {
      throw new ApiError(401, 'E-SportHub-011', 'Thông tin đăng nhập hoặc mật khẩu không chính xác.');
    }
    return makeAuthResponse(found);
  },

  me(): UserDto {
    const db = loadDb();
    return toPublicUser(requireUser(db));
  },

  courts(): CourtDto[] {
    return COURTS;
  },

  priceRules(): PriceRuleDto[] {
    return PRICE_RULES;
  },

  schedule(date: string, tierOverride?: Tier): ScheduleDto {
    const db = loadDb();
    const user = currentStoredUser(db);
    const tier: Tier = tierOverride ?? (user ? toPublicUser(user).tier : 'REGULAR');
    const nowMs = Date.now();

    const activeItems = db.orders
      .filter((o) => o.status !== 'CANCELLED')
      .flatMap((o) => o.items.map((i) => ({ ...i, orderStatus: o.status })))
      .filter((i) => i.date === date && (i.status === 'ACTIVE' || i.status === 'CHECKED_IN'));

    const courts = COURTS.map((court) => {
      const slots = [];
      for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) {
        const rule = PRICE_RULES.find((r) => h >= r.startHour && h < r.endHour) ?? PRICE_RULES[0];
        const price = tier === 'PRO' ? rule.proPrice : rule.regularPrice;
        const taken = activeItems.find((i) => i.courtId === court.id && h >= i.startHour && h < i.endHour);

        let status: SlotStatus;
        if (slotStartMs(date, h) <= nowMs) {
          status = 'PAST';
        } else if (taken) {
          status = taken.orderStatus === 'PENDING_PAYMENT' ? 'HELD' : 'BOOKED';
        } else {
          status = 'AVAILABLE';
        }

        slots.push({
          hour: h,
          label: `${pad2(h)}:00-${pad2(h + 1)}:00`,
          status,
          price,
          isPeak: rule.isPeak,
        });
      }
      return { courtId: court.id, courtName: court.name, slots };
    });

    return { date, tier, openHour: OPEN_HOUR, closeHour: CLOSE_HOUR, courts };
  },

  plans(): MembershipPlanDto[] {
    return PLANS;
  },

  myMembershipStatus(): MembershipStatusDto {
    const db = loadDb();
    const u = toPublicUser(requireUser(db));
    const remMs = u.proExpiresAtUtc ? new Date(u.proExpiresAtUtc).getTime() - Date.now() : 0;
    const isPro = remMs > 0;
    return {
      tier: isPro ? 'PRO' : 'REGULAR',
      isPro,
      proExpiresAtUtc: isPro ? u.proExpiresAtUtc : null,
      remainingDays: isPro ? Math.ceil(remMs / 86400_000) : 0,
    };
  },

  myMembershipOrders(): MembershipOrderDto[] {
    const db = loadDb();
    const u = requireUser(db);
    return db.membershipOrders
      .filter((o) => o.userId === u.id)
      .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
  },

  createMembershipOrder(planCode: string): MembershipOrderDto {
    const db = loadDb();
    const u = requireUser(db);
    const plan = PLANS.find((p) => p.code === planCode) ?? PLANS[0];
    const now = new Date();
    const code = `PRO${String(Date.now()).slice(-5)}`;
    const ord: MembershipOrderDto & { userId: string } = {
      id: `mord-${Date.now()}`,
      userId: u.id,
      code,
      planName: plan.name,
      amount: plan.price,
      status: 'PENDING',
      qrContent: `SPORTHUB-PRO|${code}|${plan.price}`,
      createdAtUtc: now.toISOString(),
      expiresAtUtc: new Date(now.getTime() + 15 * 60_000).toISOString(),
      paidAtUtc: null,
      proStartUtc: null,
      proEndUtc: null,
    };
    db.membershipOrders.unshift(ord);
    saveDb(db);
    return ord;
  },

  getMembershipOrder(id: string): MembershipOrderDto {
    const db = loadDb();
    const u = requireUser(db);
    const ord = db.membershipOrders.find((o) => o.id === id && o.userId === u.id);
    if (!ord) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy giao dịch gói Pro.');
    return ord;
  },

  confirmMembershipOrder(id: string): MembershipOrderDto {
    const db = loadDb();
    const u = requireUser(db);
    const ord = db.membershipOrders.find((o) => o.id === id && o.userId === u.id);
    if (!ord) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy giao dịch gói Pro.');
    const now = new Date();
    const baseMs = u.proExpiresAtUtc && new Date(u.proExpiresAtUtc).getTime() > now.getTime()
      ? new Date(u.proExpiresAtUtc).getTime()
      : now.getTime();
    const endIso = new Date(baseMs + 30 * 86400_000).toISOString();

    u.tier = 'PRO';
    u.proExpiresAtUtc = endIso;
    ord.status = 'SUCCESS';
    ord.paidAtUtc = now.toISOString();
    ord.proStartUtc = now.toISOString();
    ord.proEndUtc = endIso;
    saveDb(db);
    return ord;
  },

  listBookings(filter: BookingFilter): BookingOrderSummaryDto[] {
    const db = loadDb();
    const u = requireUser(db);
    const nowMs = Date.now();
    return db.orders
      .filter((o) => o.userId === u.id)
      .filter((o) => {
        const hasUpcoming = o.items.some(
          (i) => i.status === 'ACTIVE' && slotStartMs(i.date, i.startHour) > nowMs
        );
        if (filter === 'upcoming') return hasUpcoming && o.status !== 'CANCELLED' && o.status !== 'COMPLETED';
        if (filter === 'history') return !hasUpcoming || o.status === 'CANCELLED' || o.status === 'COMPLETED';
        return true;
      })
      .map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        totalAmount: o.totalAmount,
        createdAtUtc: o.createdAtUtc,
        firstDate: o.items[0]?.date ?? null,
        courtCount: new Set(o.items.map((i) => i.courtId)).size,
        slotCount: o.items.length,
      }));
  },

  bookingDetail(id: string): BookingOrderDetailDto {
    const db = loadDb();
    const u = requireUser(db);
    const ord = db.orders.find((o) => o.id === id && o.userId === u.id);
    if (!ord) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy đơn đặt sân.');
    return {
      ...ord,
      items: ord.items.map((i) => ({ ...i, canCancel: computeCanCancel(i) })),
    };
  },

  previewCancel(id: string, itemId?: string): RefundPreviewDto {
    const detail = this.bookingDetail(id);
    const targets = itemId
      ? detail.items.filter((i) => i.id === itemId && i.status === 'ACTIVE')
      : detail.items.filter((i) => i.status === 'ACTIVE');

    if (targets.length === 0) {
      return {
        allowed: false,
        paidAmount: 0,
        refundAmount: 0,
        retainedAmount: 0,
        refundPercent: 0,
        message: 'Không còn khung giờ hiệu lực để hủy.',
        errorCode: 'E-SportHub-008',
      };
    }

    const earliestMs = Math.min(...targets.map((i) => slotStartMs(i.date, i.startHour)));
    const diffHours = (earliestMs - Date.now()) / 3600_000;
    if (diffHours <= 0.5) {
      return {
        allowed: false,
        paidAmount: 0,
        refundAmount: 0,
        retainedAmount: 0,
        refundPercent: 0,
        message: 'Đã vào cửa sổ Check-in (30 phút trước giờ chơi), không thể hủy đơn.',
        errorCode: 'E-SportHub-009',
      };
    }

    const paidAmount = targets.reduce((s, i) => s + i.price, 0);
    const refundPercent = diffHours >= 8 ? 100 : 80;
    const refundAmount = Math.round((paidAmount * refundPercent) / 100);
    const retainedAmount = paidAmount - refundAmount;

    return {
      allowed: true,
      paidAmount,
      refundAmount,
      retainedAmount,
      refundPercent,
      message:
        refundPercent === 100
          ? 'Hủy trước giờ chơi từ 8 tiếng trở lên: hoàn 100% số tiền.'
          : 'Hủy dưới 8 tiếng trước giờ chơi: giữ cọc 20%, hoàn 80%.',
      errorCode: null,
    };
  },

  cancelBooking(id: string, itemId?: string): CancelResultDto {
    const preview = this.previewCancel(id, itemId);
    if (!preview.allowed) {
      throw new ApiError(400, preview.errorCode ?? 'CANCEL_DENIED', preview.message);
    }
    const db = loadDb();
    const u = requireUser(db);
    const ord = db.orders.find((o) => o.id === id && o.userId === u.id)!;
    const nowIso = new Date().toISOString();

    for (const item of ord.items) {
      if (item.status === 'ACTIVE' && (!itemId || item.id === itemId)) {
        item.status = 'CANCELLED';
        item.cancelledAtUtc = nowIso;
        item.refundAmount = Math.round((item.price * preview.refundPercent) / 100);
        item.canCancel = false;
      }
    }

    ord.refundedAmount = ord.items.reduce((s, i) => s + i.refundAmount, 0);
    const anyActive = ord.items.some((i) => i.status === 'ACTIVE');
    ord.status = anyActive ? 'PARTIALLY_CANCELLED' : 'CANCELLED';
    saveDb(db);

    return {
      order: this.bookingDetail(id),
      refund: preview,
    };
  },
};
