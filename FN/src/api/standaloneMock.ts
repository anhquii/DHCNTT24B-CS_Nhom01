import { ApiError, tokenStore } from './client';
import { SRS_ERRORS, isValidPriceMultiple } from '../constants/errors';
import type { BookingFilter } from './services';
import type {
  AuthResponse,
  BookingItemDto,
  BookingOrderDetailDto,
  BookingOrderSummaryDto,
  BookingStatus,
  CancelResultDto,
  CourtDto,
  DispatchSubStatus,
  LoginRequest,
  MembershipOrderDto,
  MembershipPlanDto,
  MembershipStatusDto,
  OwnerRevenueReportDto,
  PriceRuleDto,
  RefundPreviewDto,
  RegisterRequest,
  ScheduleDto,
  SlotStatus,
  SystemPricingConfigDto,
  Tier,
  UpdateCourtRequest,
  UpdatePriceRuleRequest,
  UserDto,
} from './types';
import { addDays, pad2, toIsoDate } from '../utils/format';

// Nâng version khóa lưu trữ để tự làm mới dữ liệu mẫu khớp SRS v1.6
const STORAGE_KEY = 'sporthub.standalone.v2';

interface StoredUser extends UserDto {
  password: string;
}

interface StandaloneDb {
  users: StoredUser[];
  courts: CourtDto[];
  pricingConfig: SystemPricingConfigDto;
  priceRules: PriceRuleDto[];
  orders: (BookingOrderDetailDto & { userId: string })[];
  membershipOrders: (MembershipOrderDto & { userId: string })[];
}

const DEFAULT_PRICING_CONFIG: SystemPricingConfigDto = {
  openHour: 8,
  closeHour: 22,
  peakStartHour: 17,
  peakEndHour: 21,
  normalPriceFree: 80_000,
  peakPriceFree: 120_000,
  normalPricePro: 50_000,
  peakPricePro: 80_000,
  proPlanPrice: 199_000,
  proDurationDays: 30,
};

const COURTS: CourtDto[] = [
  { id: 1, name: 'Sân 1', description: 'Dãy A · Gần sảnh · Thảm Yonex 4.5mm', isActive: true },
  { id: 2, name: 'Sân 2', description: 'Dãy A · Gần sảnh · Thảm Yonex 4.5mm', isActive: true },
  { id: 3, name: 'Sân 3', description: 'Dãy A · Trung tâm · Thảm Yonex 4.5mm', isActive: true },
  { id: 4, name: 'Sân 4', description: 'Dãy B · Trung tâm · Thảm Yonex 4.5mm', isActive: true },
  { id: 5, name: 'Sân 5', description: 'Dãy B · Khu trong · Thảm Yonex 4.5mm', isActive: true },
  { id: 6, name: 'Sân 6', description: 'Dãy B · Khu trong · Thảm Yonex 4.5mm', isActive: true },
];

/** Sinh danh sách khung giá chuẩn từ SystemPricingConfig (mặc định: Cao điểm 17:00–21:00; Thường 80k/120k; Pro 50k/80k). */
function buildPriceRulesFromConfig(cfg: SystemPricingConfigDto): PriceRuleDto[] {
  return [
    {
      id: 1,
      name: 'Giờ thường',
      startHour: cfg.openHour,
      endHour: cfg.peakStartHour,
      isPeak: false,
      regularPrice: cfg.normalPriceFree,
      proPrice: cfg.normalPricePro,
    },
    {
      id: 2,
      name: 'Giờ cao điểm',
      startHour: cfg.peakStartHour,
      endHour: cfg.peakEndHour,
      isPeak: true,
      regularPrice: cfg.peakPriceFree,
      proPrice: cfg.peakPricePro,
    },
    ...(cfg.peakEndHour < cfg.closeHour
      ? [
          {
            id: 3,
            name: 'Giờ thường tối',
            startHour: cfg.peakEndHour,
            endHour: cfg.closeHour,
            isPeak: false,
            regularPrice: cfg.normalPriceFree,
            proPrice: cfg.normalPricePro,
          },
        ]
      : []),
  ];
}

function buildPlans(cfg: SystemPricingConfigDto): MembershipPlanDto[] {
  return [
    {
      id: 1,
      code: 'PRO_30',
      name: `Gói Pro ${cfg.proDurationDays} ngày`,
      price: cfg.proPlanPrice,
      durationDays: cfg.proDurationDays,
      benefits: [
        `Đơn giá ưu đãi ${cfg.normalPricePro.toLocaleString('vi-VN')}đ/giờ thường và ${cfg.peakPricePro.toLocaleString('vi-VN')}đ/giờ cao điểm`,
        'Được đặt linh hoạt từng giờ lẻ (không bị chặn quy tắc đặt xen kẽ 1 giờ)',
        'Áp dụng cho mọi ngày chơi nằm trong thời hạn hiệu lực Gói Pro',
        `Gia hạn khi còn hạn sẽ cộng dồn thêm ${cfg.proDurationDays} ngày trực tiếp`,
      ],
    },
  ];
}

/** Suy ra trạng thái đơn từ danh sách hạng mục theo đúng BR-012. */
export function deriveOrderStatus(items: BookingItemDto[]): BookingStatus {
  const active = items.filter((i) => i.status === 'CONFIRMED' || i.status === 'CHECKED_IN');
  if (active.length > 0) {
    return active.some((i) => i.status === 'CHECKED_IN') ? 'CHECKED_IN' : 'CONFIRMED';
  }
  if (items.some((i) => i.status === 'COMPLETED')) return 'COMPLETED';
  if (items.some((i) => i.status === 'CANCELLED_BY_OWNER')) return 'CANCELLED_BY_OWNER';
  if (items.some((i) => i.status === 'CANCELLED_BY_USER')) return 'CANCELLED_BY_USER';
  return 'NO_SHOW_CANCELLED';
}

function createInitialDb(): StandaloneDb {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = toIsoDate(now);
  const tomorrow = addDays(today, 1);
  const pastDay = addDays(today, -2);
  const proExp = new Date(now.getTime() + 12 * 86400_000).toISOString();
  const cfg = { ...DEFAULT_PRICING_CONFIG };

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

  const uOwner: StoredUser = {
    id: 'u-owner-1',
    fullName: 'Lê Minh Quản Lý',
    phone: '0900000099',
    email: 'owner@sporthub.vn',
    role: 'OWNER',
    tier: 'PRO',
    proExpiresAtUtc: null,
    password: 'Owner@123',
  };

  const mkItem = (
    id: string,
    courtId: number,
    date: string,
    hour: number,
    price: number,
    status: BookingItemDto['status'] = 'CONFIRMED',
    paidAmount: number = price,
    refundAmount: number = 0
  ): BookingItemDto => ({
    id,
    courtId,
    courtName: `Sân ${courtId}`,
    date,
    startHour: hour,
    endHour: hour + 1,
    price,
    paidAmount,
    status,
    refundAmount,
    cancelledAtUtc:
      status === 'CANCELLED_BY_USER' || status === 'CANCELLED_BY_OWNER' || status === 'NO_SHOW_CANCELLED'
        ? nowIso
        : null,
    canCancel: status === 'CONFIRMED',
  });

  // Dữ liệu mẫu tuân thủ BR-008: đơn >= 2 sân bắt đầu bằng '0'; đơn 1 sân bắt đầu bằng số sân (1-6)
  const orders: (BookingOrderDetailDto & { userId: string })[] = [
    {
      id: 'ord-sh0001',
      userId: u1.id,
      code: 'SH0001',
      status: 'CONFIRMED',
      totalAmount: 360_000,
      paidAmount: 360_000,
      refundedAmount: 0,
      checkInCode: '084910',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0001|084910',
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
      paidAmount: 24_000, // Đơn đã cọc 20%
      refundedAmount: 0,
      checkInCode: '531590',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0002|531590',
      createdAtUtc: nowIso,
      paidAtUtc: nowIso,
      items: [mkItem('itm-4', 5, tomorrow, 17, 120_000, 'CONFIRMED', 24_000)],
    },
    {
      id: 'ord-sh0003',
      userId: u1.id,
      code: 'SH0003',
      status: 'COMPLETED',
      totalAmount: 80_000,
      paidAmount: 80_000,
      refundedAmount: 0,
      checkInCode: '405827',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0003|405827',
      createdAtUtc: new Date(now.getTime() - 3 * 86400_000).toISOString(),
      paidAtUtc: new Date(now.getTime() - 3 * 86400_000).toISOString(),
      items: [mkItem('itm-5', 4, pastDay, 9, 80_000, 'COMPLETED', 80_000)],
    },
    {
      id: 'ord-sh0004',
      userId: u2.id,
      code: 'SH0004',
      status: 'CONFIRMED',
      totalAmount: 160_000, // Pro giờ cao điểm: 80.000đ/giờ
      paidAmount: 160_000,
      refundedAmount: 0,
      checkInCode: '060218',
      checkInQrContent: 'SPORTHUB-CHECKIN|SH0004|060218',
      createdAtUtc: nowIso,
      paidAtUtc: nowIso,
      items: [
        mkItem('itm-6', 2, today, 18, 80_000),
        mkItem('itm-7', 5, tomorrow, 20, 80_000),
      ],
    },
    {
      id: 'ord-sh0005',
      userId: u1.id,
      code: 'SH0005',
      status: 'NO_SHOW_CANCELLED',
      totalAmount: 120_000,
      paidAmount: 24_000, // Đã cọc 20%, quá hạn Check-in nên giữ cọc 24.000đ
      refundedAmount: 0,
      checkInCode: null,
      checkInQrContent: null,
      createdAtUtc: new Date(now.getTime() - 2 * 86400_000).toISOString(),
      paidAtUtc: new Date(now.getTime() - 2 * 86400_000).toISOString(),
      items: [mkItem('itm-8', 3, pastDay, 18, 120_000, 'NO_SHOW_CANCELLED', 24_000, 0)],
    },
  ];

  const membershipOrders: (MembershipOrderDto & { userId: string })[] = [
    {
      id: 'mord-seed-1',
      userId: u2.id,
      code: 'PRO18204',
      planName: `Gói Pro ${cfg.proDurationDays} ngày`,
      amount: cfg.proPlanPrice,
      status: 'SUCCESS',
      qrContent: null,
      createdAtUtc: new Date(now.getTime() - 4 * 86400_000).toISOString(),
      expiresAtUtc: new Date(now.getTime() - 4 * 86400_000 + 900_000).toISOString(),
      paidAtUtc: new Date(now.getTime() - 4 * 86400_000 + 180_000).toISOString(),
      proStartUtc: new Date(now.getTime() - 4 * 86400_000).toISOString(),
      proEndUtc: proExp,
    },
  ];

  return {
    users: [u1, u2, uOwner],
    courts: COURTS.map((c) => ({ ...c })),
    pricingConfig: cfg,
    priceRules: buildPriceRulesFromConfig(cfg),
    orders,
    membershipOrders,
  };
}

function loadDb(): StandaloneDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StandaloneDb;
      let dirty = false;
      if (!Array.isArray(parsed.users)) {
        const seeded = createInitialDb();
        saveDb(seeded);
        return seeded;
      }
      if (!parsed.pricingConfig) {
        parsed.pricingConfig = { ...DEFAULT_PRICING_CONFIG };
        dirty = true;
      }
      if (!Array.isArray(parsed.courts) || parsed.courts.length === 0) {
        parsed.courts = COURTS.map((c) => ({ ...c }));
        dirty = true;
      }
      if (!Array.isArray(parsed.priceRules) || parsed.priceRules.length === 0) {
        parsed.priceRules = buildPriceRulesFromConfig(parsed.pricingConfig);
        dirty = true;
      }
      if (!Array.isArray(parsed.orders)) {
        parsed.orders = createInitialDb().orders;
        dirty = true;
      }
      if (!Array.isArray(parsed.membershipOrders)) {
        parsed.membershipOrders = createInitialDb().membershipOrders;
        dirty = true;
      }
      if (dirty) saveDb(parsed);
      return parsed;
    }
  } catch {
    // bỏ qua lỗi đọc localStorage
  }
  const seeded = createInitialDb();
  saveDb(seeded);
  return seeded;
}

function saveDb(db: StandaloneDb) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // bỏ qua lỗi ghi localStorage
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

function requireOwner(db: StandaloneDb): StoredUser {
  const u = requireUser(db);
  if (u.role !== 'OWNER') {
    throw new ApiError(403, 'E-SportHub-009', SRS_ERRORS['E-SportHub-009']);
  }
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

/** BR-009 & FR-007: Khách hủy được khi CONFIRMED và Now < StartTime - 15 phút. */
function computeCanCancel(item: BookingItemDto): boolean {
  if (item.status !== 'CONFIRMED') return false;
  const diffMin = (slotStartMs(item.date, item.startHour) - Date.now()) / 60_000;
  return diffMin > 15;
}

export const standaloneMock = {
  register(body: RegisterRequest): AuthResponse {
    const db = loadDb();
    if (db.users.some((u) => u.phone === body.phone.trim())) {
      throw new ApiError(409, 'E-SportHub-012', SRS_ERRORS['E-SportHub-012']);
    }
    if (db.users.some((u) => u.email.toLowerCase() === body.email.trim().toLowerCase())) {
      throw new ApiError(409, 'E-SportHub-012', SRS_ERRORS['E-SportHub-012']);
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
      throw new ApiError(401, 'E-SportHub-012', SRS_ERRORS['E-SportHub-012']);
    }
    return makeAuthResponse(found);
  },

  me(): UserDto {
    const db = loadDb();
    return toPublicUser(requireUser(db));
  },

  courts(): CourtDto[] {
    const db = loadDb();
    return db.courts ?? COURTS;
  },

  priceRules(): PriceRuleDto[] {
    const db = loadDb();
    return db.priceRules ?? buildPriceRulesFromConfig(db.pricingConfig);
  },

  pricingConfig(): SystemPricingConfigDto {
    const db = loadDb();
    return { ...db.pricingConfig };
  },

  schedule(date: string, tierOverride?: Tier): ScheduleDto {
    const db = loadDb();
    const cfg = db.pricingConfig;
    const user = currentStoredUser(db);
    const isProForDate =
      !!user?.proExpiresAtUtc &&
      slotStartMs(date, 0) <= new Date(user.proExpiresAtUtc).getTime();
    const tier: Tier = tierOverride ?? (isProForDate ? 'PRO' : 'REGULAR');
    const nowMs = Date.now();
    const activeCourts = (db.courts ?? COURTS).filter((c) => c.isActive !== false);
    const rules = db.priceRules ?? buildPriceRulesFromConfig(cfg);

    const activeItems = db.orders
      .flatMap((o) => o.items)
      .filter((i) => i.date === date && (i.status === 'CONFIRMED' || i.status === 'CHECKED_IN'));

    const courts = activeCourts.map((court) => {
      const slots = [];
      for (let h = cfg.openHour; h < cfg.closeHour; h++) {
        const rule = rules.find((r) => h >= r.startHour && h < r.endHour) ?? rules[0];
        const price = tier === 'PRO' ? rule.proPrice : rule.regularPrice;
        const taken = activeItems.find((i) => i.courtId === court.id && h >= i.startHour && h < i.endHour);

        const startMs = slotStartMs(date, h);
        const endMs = slotStartMs(date, h + 1);
        const isOngoing = startMs <= nowMs && nowMs < endMs;

        let status: SlotStatus;
        let dispatchSubStatus: DispatchSubStatus | undefined;

        if (taken) {
          status = 'BOOKED';
          const remaining = Math.max(0, taken.price - taken.paidAmount);
          if (nowMs >= endMs && remaining > 0) {
            dispatchSubStatus = 'UNPAID';
          } else if (taken.status === 'CHECKED_IN') {
            dispatchSubStatus = 'CHECKED_IN';
          } else {
            dispatchSubStatus = 'WAITING_CHECKIN';
          }
        } else if (startMs <= nowMs) {
          status = 'PAST';
        } else {
          status = 'AVAILABLE';
        }

        slots.push({
          hour: h,
          label: `${pad2(h)}:00-${pad2(h + 1)}:00`,
          status,
          price,
          isPeak: rule.isPeak,
          isOngoing,
          dispatchSubStatus,
        });
      }
      return { courtId: court.id, courtName: court.name, slots };
    });

    return { date, tier, openHour: cfg.openHour, closeHour: cfg.closeHour, courts };
  },

  plans(): MembershipPlanDto[] {
    const db = loadDb();
    return buildPlans(db.pricingConfig);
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
    const plans = buildPlans(db.pricingConfig);
    const plan = plans.find((p) => p.code === planCode) ?? plans[0];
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
    const durationDays = db.pricingConfig.proDurationDays || 30;
    const baseMs =
      u.proExpiresAtUtc && new Date(u.proExpiresAtUtc).getTime() > now.getTime()
        ? new Date(u.proExpiresAtUtc).getTime()
        : now.getTime();
    const endIso = new Date(baseMs + durationDays * 86400_000).toISOString();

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
      .map((o) => ({ ...o, status: deriveOrderStatus(o.items) }))
      .filter((o) => {
        const hasUpcoming = o.items.some(
          (i) => (i.status === 'CONFIRMED' || i.status === 'CHECKED_IN') && slotStartMs(i.date, i.startHour) > nowMs
        );
        if (filter === 'upcoming') {
          return hasUpcoming && (o.status === 'CONFIRMED' || o.status === 'CHECKED_IN');
        }
        if (filter === 'history') {
          return !hasUpcoming || (o.status !== 'CONFIRMED' && o.status !== 'CHECKED_IN');
        }
        return true;
      })
      .map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        totalAmount: o.items.reduce((s, i) => s + i.price, 0),
        paidAmount: o.items.reduce((s, i) => s + i.paidAmount, 0),
        refundedAmount: o.items.reduce((s, i) => s + i.refundAmount, 0),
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
    const derivedStatus = deriveOrderStatus(ord.items);
    const isCodeActive = derivedStatus === 'CONFIRMED' || derivedStatus === 'CHECKED_IN';
    return {
      ...ord,
      status: derivedStatus,
      totalAmount: ord.items.reduce((s, i) => s + i.price, 0),
      paidAmount: ord.items.reduce((s, i) => s + i.paidAmount, 0),
      refundedAmount: ord.items.reduce((s, i) => s + i.refundAmount, 0),
      checkInCode: isCodeActive ? ord.checkInCode : null,
      checkInQrContent: isCodeActive ? ord.checkInQrContent : null,
      items: ord.items.map((i) => ({ ...i, canCancel: computeCanCancel(i) })),
    };
  },

  /** Tính hoàn tiền theo đúng bảng BR-010 & mốc cửa sổ 15 phút (FR-007, E-SportHub-013). */
  previewCancel(id: string, itemId?: string): RefundPreviewDto {
    const detail = this.bookingDetail(id);
    const targets = itemId
      ? detail.items.filter((i) => i.id === itemId && i.status === 'CONFIRMED')
      : detail.items.filter((i) => i.status === 'CONFIRMED');

    if (targets.length === 0) {
      return {
        allowed: false,
        paidAmount: 0,
        refundAmount: 0,
        retainedAmount: 0,
        refundPercent: 0,
        message: SRS_ERRORS['E-SportHub-007'],
        errorCode: 'E-SportHub-007',
      };
    }

    const earliestMs = Math.min(...targets.map((i) => slotStartMs(i.date, i.startHour)));
    const diffMs = earliestMs - Date.now();
    const diffMin = diffMs / 60_000;
    const diffHours = diffMs / 3600_000;

    // Biên 15 phút trước giờ bắt đầu (Now >= StartTime - 15 phút → từ chối với E-SportHub-013)
    if (diffMin <= 15) {
      return {
        allowed: false,
        paidAmount: 0,
        refundAmount: 0,
        retainedAmount: 0,
        refundPercent: 0,
        message: SRS_ERRORS['E-SportHub-013'],
        errorCode: 'E-SportHub-013',
      };
    }

    const subtotal = targets.reduce((s, i) => s + i.price, 0);
    const paidAmount = targets.reduce((s, i) => s + i.paidAmount, 0);

    if (diffHours >= 8) {
      return {
        allowed: true,
        paidAmount,
        refundAmount: paidAmount,
        retainedAmount: 0,
        refundPercent: 100,
        message: 'Hủy trước giờ bắt đầu từ 08 giờ trở lên: hoàn 100% số tiền đã trả.',
        errorCode: null,
      };
    }

    // Dưới 08 giờ: giữ cọc 20% thành tiền hạng mục; hoàn = max(0, ItemPaidAmount - giữ lại)
    const keepAmount = Math.round(subtotal * 0.2);
    const refundAmount = Math.max(0, paidAmount - keepAmount);
    const retainedAmount = paidAmount - refundAmount;
    const refundPercent = paidAmount > 0 ? Math.round((refundAmount / paidAmount) * 100) : 0;

    return {
      allowed: true,
      paidAmount,
      refundAmount,
      retainedAmount,
      refundPercent,
      message:
        refundAmount > 0
          ? 'Hủy dưới 08 giờ trước giờ bắt đầu: giữ cọc 20% thành tiền, hoàn phần chênh lệch đã thanh toán.'
          : 'Hủy dưới 08 giờ trước giờ bắt đầu: không hoàn tiền (giữ cọc 20%).',
      errorCode: null,
    };
  },

  cancelBooking(id: string, itemId?: string): CancelResultDto {
    const preview = this.previewCancel(id, itemId);
    if (!preview.allowed) {
      throw new ApiError(400, preview.errorCode ?? 'E-SportHub-013', preview.message);
    }
    const db = loadDb();
    const u = requireUser(db);
    const ord = db.orders.find((o) => o.id === id && o.userId === u.id)!;
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    for (const item of ord.items) {
      if (item.status === 'CONFIRMED' && (!itemId || item.id === itemId)) {
        const diffHours = (slotStartMs(item.date, item.startHour) - nowMs) / 3600_000;
        const keep = diffHours >= 8 ? 0 : Math.round(item.price * 0.2);
        const refund = Math.max(0, item.paidAmount - keep);

        item.status = 'CANCELLED_BY_USER';
        item.cancelledAtUtc = nowIso;
        item.refundAmount = refund;
        item.canCancel = false;
      }
    }

    ord.refundedAmount = ord.items.reduce((s, i) => s + i.refundAmount, 0);
    ord.status = deriveOrderStatus(ord.items);
    saveDb(db);

    return {
      order: this.bookingDetail(id),
      refund: preview,
    };
  },

  // ===== UC-14: Chủ sân cấu hình sân & bảng giá =====
  ownerCourts(): CourtDto[] {
    const db = loadDb();
    requireOwner(db);
    return db.courts ?? COURTS;
  },

  updateCourt(id: number, body: UpdateCourtRequest): CourtDto {
    const db = loadDb();
    requireOwner(db);
    if (!body.name.trim()) {
      throw new ApiError(400, 'E-SportHub-400', 'Tên sân không được để trống.');
    }
    const list = db.courts ?? COURTS.map((c) => ({ ...c }));
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy sân.');
    const activeCount = list.filter((c) => (c.id === id ? body.isActive : c.isActive !== false)).length;
    if (activeCount === 0) {
      throw new ApiError(400, 'E-SportHub-400', 'Cần duy trì ít nhất 1 sân ở trạng thái hoạt động.');
    }
    list[idx] = {
      ...list[idx],
      name: body.name.trim(),
      description: body.description.trim(),
      isActive: body.isActive,
    };
    db.courts = list;
    saveDb(db);
    return list[idx];
  },

  updatePriceRules(rules: UpdatePriceRuleRequest[]): PriceRuleDto[] {
    const db = loadDb();
    requireOwner(db);
    for (const r of rules) {
      if (!isValidPriceMultiple(r.regularPrice) || !isValidPriceMultiple(r.proPrice)) {
        throw new ApiError(400, 'E-SportHub-014', SRS_ERRORS['E-SportHub-014']);
      }
      if (r.proPrice > r.regularPrice) {
        throw new ApiError(400, 'E-SportHub-014', 'Giá ưu đãi Gói Pro không được cao hơn giá Gói Thường.');
      }
      if (r.startHour < 0 || r.endHour > 24 || r.startHour >= r.endHour) {
        throw new ApiError(400, 'E-SportHub-400', 'Khung giờ bắt đầu phải nhỏ hơn khung giờ kết thúc.');
      }
    }
    db.priceRules = rules.map((r) => ({ ...r }));
    // Đồng bộ lại vào pricingConfig
    const normalRule = rules.find((r) => !r.isPeak);
    const peakRule = rules.find((r) => r.isPeak);
    if (normalRule) {
      db.pricingConfig.normalPriceFree = normalRule.regularPrice;
      db.pricingConfig.normalPricePro = normalRule.proPrice;
    }
    if (peakRule) {
      db.pricingConfig.peakPriceFree = peakRule.regularPrice;
      db.pricingConfig.peakPricePro = peakRule.proPrice;
      db.pricingConfig.peakStartHour = peakRule.startHour;
      db.pricingConfig.peakEndHour = peakRule.endHour;
    }
    saveDb(db);
    return db.priceRules;
  },

  updatePricingConfig(config: SystemPricingConfigDto): SystemPricingConfigDto {
    const db = loadDb();
    requireOwner(db);
    const prices = [
      config.normalPriceFree,
      config.peakPriceFree,
      config.normalPricePro,
      config.peakPricePro,
      config.proPlanPrice,
    ];
    if (prices.some((p) => !isValidPriceMultiple(p))) {
      throw new ApiError(400, 'E-SportHub-014', SRS_ERRORS['E-SportHub-014']);
    }
    if (config.openHour < 0 || config.closeHour > 24 || config.openHour >= config.closeHour) {
      throw new ApiError(400, 'E-SportHub-400', 'Giờ mở cửa phải nhỏ hơn giờ đóng cửa.');
    }
    if (
      config.peakStartHour < config.openHour ||
      config.peakEndHour > config.closeHour ||
      config.peakStartHour >= config.peakEndHour
    ) {
      throw new ApiError(400, 'E-SportHub-400', 'Khung giờ cao điểm phải nằm trong giờ hoạt động.');
    }
    db.pricingConfig = { ...config };
    db.priceRules = buildPriceRulesFromConfig(db.pricingConfig);
    saveDb(db);
    return { ...db.pricingConfig };
  },

  // ===== UC-15: Chủ sân thống kê doanh thu (03 nguồn theo FR-014) =====
  ownerRevenue(fromDate: string, toDate: string): OwnerRevenueReportDto {
    const db = loadDb();
    requireOwner(db);
    const cfg = db.pricingConfig;
    const courts = db.courts ?? COURTS;
    const startIso = fromDate <= toDate ? fromDate : toDate;
    const endIso = fromDate <= toDate ? toDate : fromDate;

    const days: string[] = [];
    let cursor = startIso;
    let safety = 0;
    while (cursor <= endIso && safety < 62) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
      safety++;
    }

    const paidMemberships = db.membershipOrders.filter((m) => m.status === 'SUCCESS');
    const allItemsInRange = db.orders
      .flatMap((o) => o.items)
      .filter((item) => item.date >= startIso && item.date <= endIso);

    const dailySeries = days.map((d) => {
      const dayItems = allItemsInRange.filter((item) => item.date === d);

      // Nguồn 1: Ca chơi hoàn tất (hoặc đã xác nhận thu tiền trên mock)
      const completedRev = dayItems
        .filter((i) => i.status === 'COMPLETED')
        .reduce((sum, i) => sum + i.paidAmount, 0);

      // Nguồn 2: Tiền cọc giữ lại từ hủy / quá hạn (CANCELLED_BY_USER, NO_SHOW_CANCELLED)
      const retainedRev = dayItems
        .filter((i) => i.status === 'CANCELLED_BY_USER' || i.status === 'NO_SHOW_CANCELLED')
        .reduce((sum, i) => sum + Math.max(0, i.paidAmount - i.refundAmount), 0);

      // Nguồn 3: Phí Gói Pro
      const membershipRevenue = paidMemberships
        .filter((m) => (m.paidAtUtc ?? m.createdAtUtc).slice(0, 10) === d)
        .reduce((sum, m) => sum + m.amount, 0);

      const refundAmount = dayItems.reduce((sum, i) => sum + i.refundAmount, 0);
      const bookedHours = dayItems.filter(
        (i) => i.status === 'CONFIRMED' || i.status === 'CHECKED_IN' || i.status === 'COMPLETED'
      ).length;

      return {
        date: d,
        bookingRevenue: completedRev,
        retainedDepositRevenue: retainedRev,
        membershipRevenue,
        refundAmount,
        netRevenue: completedRev + retainedRev + membershipRevenue,
        bookedHours,
      };
    });

    const totalOpenHoursPerCourt = Math.max(1, days.length * (cfg.closeHour - cfg.openHour));
    const courtBreakdown = courts.map((court) => {
      const items = allItemsInRange.filter((i) => i.courtId === court.id);
      const bookedHours = items.filter(
        (i) => i.status === 'CONFIRMED' || i.status === 'CHECKED_IN' || i.status === 'COMPLETED'
      ).length;
      const grossRevenue = items.reduce((s, i) => s + i.paidAmount, 0);
      const refundAmount = items.reduce((s, i) => s + i.refundAmount, 0);
      return {
        courtId: court.id,
        courtName: court.name,
        bookedHours,
        occupancyPercent: Math.min(100, Math.round((bookedHours / totalOpenHoursPerCourt) * 100)),
        grossRevenue,
        refundAmount,
        netRevenue: Math.max(0, grossRevenue - refundAmount),
      };
    });

    const completedBookingRevenue = allItemsInRange
      .filter((i) => i.status === 'COMPLETED')
      .reduce((s, i) => s + i.paidAmount, 0);

    const retainedDepositRevenue = allItemsInRange
      .filter((i) => i.status === 'CANCELLED_BY_USER' || i.status === 'NO_SHOW_CANCELLED')
      .reduce((s, i) => s + Math.max(0, i.paidAmount - i.refundAmount), 0);

    const membershipRevenue = dailySeries.reduce((s, d) => s + d.membershipRevenue, 0);
    const grossBookingRevenue = allItemsInRange.reduce((s, i) => s + i.paidAmount, 0);
    const totalRefundAmount = allItemsInRange.reduce((s, i) => s + i.refundAmount, 0);
    const totalBookedHours = dailySeries.reduce((s, d) => s + d.bookedHours, 0);

    const completedItems = allItemsInRange.filter((i) => i.status === 'COMPLETED').length;
    const cancelledItems = allItemsInRange.filter(
      (i) => i.status === 'CANCELLED_BY_USER' || i.status === 'CANCELLED_BY_OWNER'
    ).length;
    const noShowItems = allItemsInRange.filter((i) => i.status === 'NO_SHOW_CANCELLED').length;

    const ordersInWindow = db.orders.filter((o) =>
      o.items.some((i) => i.date >= startIso && i.date <= endIso)
    );

    return {
      fromDate: startIso,
      toDate: endIso,
      completedBookingRevenue,
      retainedDepositRevenue,
      membershipRevenue,
      grossBookingRevenue,
      totalRefundAmount,
      netRevenue: completedBookingRevenue + retainedDepositRevenue + membershipRevenue,
      totalOrders: ordersInWindow.length,
      completedItems,
      cancelledItems,
      noShowItems,
      cancelledOrders: ordersInWindow.filter((o) => {
        const st = deriveOrderStatus(o.items);
        return st === 'CANCELLED_BY_USER' || st === 'CANCELLED_BY_OWNER' || st === 'NO_SHOW_CANCELLED';
      }).length,
      totalBookedHours,
      dailySeries,
      courtBreakdown,
    };
  },
};
