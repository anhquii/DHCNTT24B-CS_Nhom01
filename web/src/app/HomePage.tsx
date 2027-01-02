import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  X,
} from '@phosphor-icons/react';
import { sharedScheduleApi as scheduleApi } from '../lib/mappers';
import type { CourtScheduleDto, PriceRuleDto, ScheduleDto, SlotDto } from '../lib/types';
import { useAuth } from '../auth/useAuth';
import { useToast } from '../shared/toastContext';
import { useLiveToday } from '../shared/useLiveToday';
import { hasAlternateHourGap, slotKey, type SelectedSlot } from '../features/uc-03-lich-san/slotUtils';
import { groupSelectedByCourt, saveBookingDraft } from '../features/uc-04-dat-san/onlineBookingApi';
import { routes } from './routes';
import { SRS_ERRORS } from '../lib/errors';
import { getCourtSubtitle } from '../lib/courtMeta';
import {
  BOOKING_WINDOW_DAYS,
  addDays,
  clampIsoDate,
  formatDate,
  formatMoney,
  pad2,
} from '../lib/format';

interface HeroSlide {
  titlePrefix: string;
  titleItalic: string;
  titleLine2: string;
  subtitle: string;
}

const HERO_BG_IMAGE = '/images/hero-home-static.jpg';

const HERO_SLIDES: HeroSlide[] = [
  {
    titlePrefix: 'Cầu Lông',
    titleItalic: 'Vượt Giới Hạn.',
    titleLine2: 'Đặt Sân Chuẩn Thi Đấu.',
    subtitle:
      '6 sân thảm chuẩn thi đấu, ánh sáng LED chống chói — chọn khung giờ yêu thích và nhận sân trong 30 giây.',
  },
  {
    titlePrefix: 'Đặt Sân',
    titleItalic: 'Trong 30 Giây.',
    titleLine2: 'Vung Vợt Hết Mình.',
    subtitle:
      'Tra cứu lưới 14 khung giờ trực tiếp, cọc nhanh 20% qua mã QR và hưởng giá ưu đãi hội viên Pro.',
  },
];

const COURT_VISUALS: Record<number, { image: string; tagline: string; badge: string; italicTag: string }> = {
  1: {
    image: '/images/court-cluster.jpg',
    tagline: 'Vị trí đầu dãy A thoáng đãng, thảm Yonex 4.5mm bám sân và ánh sáng tiêu chuẩn.',
    badge: 'Dãy A · Đầu dãy',
    italicTag: 'Đầu Dãy A',
  },
  2: {
    image: '/images/hero-court-banner.jpg',
    tagline: 'Khu vực trung tâm dãy A, khoảng lùi cuối sân rộng rãi phù hợp đánh đôi tốc độ cao.',
    badge: 'Dãy A · Trung tâm',
    italicTag: 'Trung Tâm A',
  },
  3: {
    image: '/images/trangchu.png',
    tagline: 'Góc cuối dãy A yên tĩnh, ít gió lùa, lý tưởng cho các buổi tập kỹ thuật chuyên sâu.',
    badge: 'Dãy A · Cuối dãy',
    italicTag: 'Chuẩn Thi Đấu',
  },
  4: {
    image: '/images/hero-court-banner.jpg',
    tagline: 'Sân đầu dãy B gần sảnh chờ và khu vực ghế nghỉ, thuận tiện cho nhóm bạn đông người.',
    badge: 'Dãy B · Đầu dãy',
    italicTag: 'Đầu Dãy B',
  },
  5: {
    image: '/images/court-cluster.jpg',
    tagline: 'Sân trung tâm dãy B với sàn giảm chấn êm ái, góc nhìn thoáng và đèn LED đồng đều.',
    badge: 'Dãy B · Trung tâm',
    italicTag: 'Trung Tâm B',
  },
  6: {
    image: '/images/trangchu.png',
    tagline: 'Sân cuối dãy B riêng tư, độ nảy chuẩn xác cho các trận giao hữu và giải phong trào.',
    badge: 'Dãy B · Cuối dãy',
    italicTag: 'Cuối Dãy B',
  },
};

interface DottedMetric {
  label: string;
  valueLabel: string;
  filledDots: number;
  totalDots: number;
}

const BENTO_METRICS: DottedMetric[] = [
  { label: 'Thảm BWF', valueLabel: '100%', filledDots: 16, totalDots: 16 },
  { label: 'Đèn LED', valueLabel: '95%', filledDots: 15, totalDots: 16 },
  { label: 'QR < 30s', valueLabel: '98%', filledDots: 16, totalDots: 16 },
];

interface RollingStat {
  target: number;
  suffix: string;
  label: string;
}

const ROLLING_STATS: RollingStat[] = [
  { target: 6, suffix: ' sân', label: 'Sân thi đấu chuẩn BWF' },
  { target: 84, suffix: '+', label: 'Ca giờ mở mỗi ngày' },
  { target: 14, suffix: 'h', label: 'Hoạt động 08:00 – 22:00' },
  { target: 30, suffix: 's', label: 'Check-in bằng mã QR' },
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function RollingCounter({
  target,
  suffix,
  active,
  reducedMotion,
}: {
  target: number;
  suffix: string;
  active: boolean;
  reducedMotion: boolean;
}) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!active || reducedMotion) return;
    let raf = 0;
    const duration = 1100;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(eased * target));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, target, reducedMotion]);

  const displayVal = reducedMotion && active ? target : val;

  return (
    <span>
      {displayVal}
      {suffix}
    </span>
  );
}

export function HomePage() {
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const today = useLiveToday();
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS);
  const reducedMotion = usePrefersReducedMotion();

  // Hero cross-fade state (nhẹ nhàng, không gắn mũi tên rườm rà giống video mẫu)
  const [heroIdx, setHeroIdx] = useState(0);

  // Live schedule & price rules
  const [schedule, setSchedule] = useState<ScheduleDto | null>(null);
  const [priceRules, setPriceRules] = useState<PriceRuleDto[]>([]);

  // Coverflow carousel state (0..5 cho Sân 1..6, mặc định Sân 3 ở giữa)
  const [activeCourtIdx, setActiveCourtIdx] = useState(2);

  // Split-panel Booking Detail Sheet state (giống modal ở 00:14–00:18 của video)
  const [sheetCourtId, setSheetCourtId] = useState<number | null>(null);
  const isSheetOpen = sheetCourtId !== null;
  const [sheetDate, setSheetDate] = useState(today);
  const [sheetSchedule, setSheetSchedule] = useState<ScheduleDto | null>(null);
  const [loadedSheetDate, setLoadedSheetDate] = useState<string | null>(null);
  const sheetLoading = isSheetOpen && loadedSheetDate !== sheetDate;
  const [sheetSelected, setSheetSelected] = useState<SelectedSlot[]>([]);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarViewMonth, setCalendarViewMonth] = useState(() => {
    const [y, m] = today.split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  // Bento interactive Pro toggle + scroll-triggered animations
  const [proPreviewOn, setProPreviewOn] = useState(true);
  const [bentoVisible, setBentoVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const [statsVisible, setStatsVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const bentoRef = useRef<HTMLElement>(null);
  const statsRef = useRef<HTMLElement>(null);
  const calendarPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  // Tải lịch hôm nay & bảng giá chuẩn
  useEffect(() => {
    let active = true;
    Promise.all([scheduleApi.schedule(today), scheduleApi.priceRules()])
      .then(([sched, rules]) => {
        if (!active) return;
        setSchedule(sched);
        setPriceRules(rules);
      })
      .catch(() => {
        // Giữ dữ liệu mặc định theo cấu hình SRS nếu mất kết nối
      });
    return () => {
      active = false;
    };
  }, [today]);

  // Tải lịch cho detail sheet khi mở hoặc đổi ngày (giữ nguyên các khung giờ đã chọn khi chuyển sân)
  useEffect(() => {
    if (!isSheetOpen) return;
    let active = true;
    scheduleApi
      .schedule(sheetDate)
      .then((sched) => {
        if (!active) return;
        setSheetSchedule(sched);
      })
      .catch(() => {
        if (!active) return;
        if (schedule && sheetDate === today) setSheetSchedule(schedule);
      })
      .finally(() => {
        if (active) setLoadedSheetDate(sheetDate);
      });
    return () => {
      active = false;
    };
  }, [isSheetOpen, sheetDate, schedule, today]);

  // Scroll observers cho Bento dotted bars & Rolling stat counters
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target === bentoRef.current) setBentoVisible(true);
          if (entry.target === statsRef.current) setStatsVisible(true);
        });
      },
      { threshold: 0.2 },
    );
    if (bentoRef.current) obs.observe(bentoRef.current);
    if (statsRef.current) obs.observe(statsRef.current);
    return () => obs.disconnect();
  }, []);

  // Đóng popover lịch khi bấm ra ngoài
  useEffect(() => {
    if (!calendarOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (calendarPopoverRef.current && !calendarPopoverRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [calendarOpen]);

  // Danh sách ô ngày cho lịch tùy chỉnh (làm sáng hôm nay + 7 ngày kế tiếp)
  const calendarDays = useMemo(() => {
    const { year, month } = calendarViewMonth;
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Thứ 2 = 0 ... Chủ nhật = 6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      const d = new Date(year, month, 1 - startOffset + idx);
      const iso = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const inCurrentMonth = d.getMonth() === month;
      const isSelectable = iso >= today && iso <= maxDate;
      const isSelected = iso === sheetDate;
      const isToday = iso === today;
      return {
        iso,
        dayNum: d.getDate(),
        inCurrentMonth,
        isSelectable,
        isSelected,
        isToday,
      };
    });
  }, [calendarViewMonth, today, maxDate, sheetDate]);

  const shiftCalendarMonth = (delta: number) => {
    setCalendarViewMonth(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const pricingRange = useMemo(() => {
    const regularMin = priceRules.length > 0 ? Math.min(...priceRules.map((r) => r.regularPrice)) : 80_000;
    const regularMax = priceRules.length > 0 ? Math.max(...priceRules.map((r) => r.regularPrice)) : 120_000;
    const proMin = priceRules.length > 0 ? Math.min(...priceRules.map((r) => r.proPrice)) : 50_000;
    const proMax = priceRules.length > 0 ? Math.max(...priceRules.map((r) => r.proPrice)) : 80_000;
    return { regularMin, regularMax, proMin, proMax };
  }, [priceRules]);

  const isProUser = user?.tier === 'PRO' || schedule?.tier === 'PRO';
  const basePrice = isProUser ? pricingRange.proMin : pricingRange.regularMin;

  // Danh sách 6 sân cho Coverflow Carousel
  const courtCards = useMemo(() => {
    return [1, 2, 3, 4, 5, 6].map((id) => {
      const live = schedule?.courts.find((c) => c.courtId === id);
      const visual = COURT_VISUALS[id];
      const totalSlots = live?.slots.length ?? 14;
      const freeSlots = live ? live.slots.filter((s) => s.status === 'AVAILABLE').length : 9;
      return {
        courtId: id,
        courtName: live?.courtName ?? `Sân ${id}`,
        subtitle: getCourtSubtitle(id),
        tagline: visual.tagline,
        badge: visual.badge,
        italicTag: visual.italicTag,
        image: visual.image,
        freeSlots,
        totalSlots,
        startingPrice: basePrice,
      };
    });
  }, [schedule, basePrice]);

  const stepCarousel = useCallback((delta: number) => {
    setActiveCourtIdx((prev) => (prev + delta + 6) % 6);
  }, []);

  const sheetCourtIds = useMemo(() => courtCards.map((c) => c.courtId), [courtCards]);

  const stepSheetCourt = useCallback(
    (delta: number) => {
      if (sheetCourtId === null || sheetCourtIds.length === 0) return;
      const currentIdx = sheetCourtIds.indexOf(sheetCourtId);
      const safeIdx = currentIdx >= 0 ? currentIdx : 0;
      const nextIdx = (safeIdx + delta + sheetCourtIds.length) % sheetCourtIds.length;
      setSheetCourtId(sheetCourtIds[nextIdx]);
      setActiveCourtIdx(nextIdx);
      setCalendarOpen(false);
    },
    [sheetCourtId, sheetCourtIds],
  );

  const changeSheetDate = (nextDate: string) => {
    if (nextDate === sheetDate) return;
    setSheetDate(nextDate);
    setSheetSelected([]);
  };

  // Đóng detail sheet bằng phím Esc + chuyển sân bằng phím mũi tên + khóa cuộn nền
  useEffect(() => {
    if (sheetCourtId === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (calendarOpen) setCalendarOpen(false);
        else setSheetCourtId(null);
      } else if (!calendarOpen && e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSheetCourt(-1);
      } else if (!calendarOpen && e.key === 'ArrowRight') {
        e.preventDefault();
        stepSheetCourt(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sheetCourtId, calendarOpen, stepSheetCourt]);

  const openCourtSheet = (courtId: number) => {
    setSheetDate(today);
    setSheetSelected([]);
    setSheetSchedule(schedule);
    setLoadedSheetDate(schedule ? today : null);
    setCalendarOpen(false);
    const [y, m] = today.split('-').map(Number);
    setCalendarViewMonth({ year: y, month: m - 1 });
    setSheetCourtId(courtId);
  };

  // Xử lý bấm ô giờ trong Detail Sheet (giữ nguyên toàn bộ luật BR-006, BR-007, D-01)
  const activeSheetCourt: CourtScheduleDto | null = useMemo(() => {
    if (sheetCourtId === null) return null;
    const src = sheetSchedule ?? schedule;
    return src?.courts.find((c) => c.courtId === sheetCourtId) ?? null;
  }, [sheetCourtId, sheetSchedule, schedule]);

  const sheetSelectedSet = useMemo(
    () => new Set(sheetSelected.map((s) => slotKey(s.courtId, s.hour))),
    [sheetSelected],
  );

  const handleSheetSlotClick = (court: CourtScheduleDto, slot: SlotDto) => {
    const role = user?.role ?? 'CUSTOMER';
    const tier = sheetSchedule?.tier ?? schedule?.tier ?? 'FREE';
    const canOwnerBookOngoing = role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing;

    if (slot.status === 'PAST' && !canOwnerBookOngoing) {
      toast.show(`${SRS_ERRORS['E-SportHub-001']} (E-SportHub-001)`, 'warning');
      return;
    }
    if (slot.status === 'BOOKED') {
      toast.show(`${SRS_ERRORS['E-SportHub-002']} (E-SportHub-002)`, 'warning');
      return;
    }

    const item: SelectedSlot = {
      courtId: court.courtId,
      courtName: court.courtName,
      date: sheetDate,
      hour: slot.hour,
      price: slot.price,
    };

    const k = slotKey(court.courtId, slot.hour);
    const exists = sheetSelectedSet.has(k);
    const next = exists
      ? sheetSelected.filter((s) => slotKey(s.courtId, s.hour) !== k)
      : [...sheetSelected, item];

    if (role === 'CUSTOMER' && tier === 'FREE' && hasAlternateHourGap(next, court.courtId)) {
      toast.show(`${SRS_ERRORS['E-SportHub-003']} (E-SportHub-003)`, 'warning');
      return;
    }

    setSheetSelected(next);
  };

  const sheetTotalPrice = sheetSelected.reduce((sum, s) => sum + s.price, 0);
  const selectedByCourt = useMemo(() => {
    const map = new Map<number, { courtId: number; courtName: string; count: number }>();
    for (const slot of sheetSelected) {
      const existing = map.get(slot.courtId);
      if (existing) existing.count += 1;
      else map.set(slot.courtId, { courtId: slot.courtId, courtName: slot.courtName, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.courtId - b.courtId);
  }, [sheetSelected]);
  const hasOtherCourtSelected = selectedByCourt.some((c) => c.courtId !== sheetCourtId);
  const sheetCourtIndex = sheetCourtId !== null ? sheetCourtIds.indexOf(sheetCourtId) : -1;
  const prevSheetCourt =
    sheetCourtIndex >= 0
      ? courtCards[(sheetCourtIndex - 1 + courtCards.length) % courtCards.length]
      : null;
  const nextSheetCourt =
    sheetCourtIndex >= 0
      ? courtCards[(sheetCourtIndex + 1) % courtCards.length]
      : null;
  const currentHero = HERO_SLIDES[heroIdx];
  const sheetVisual = sheetCourtId !== null ? COURT_VISUALS[sheetCourtId] : null;

  return (
    <div className="ed-home">
      {/* ===== 1. HERO FULL-BLEED EDITORIAL (98% KHỚP VIDEO 00:00) ===== */}
      <section className="ed-hero" aria-label="Giới thiệu SportHub">
        <div className="ed-hero-stage">
          <div
            className="ed-hero-bg is-active"
            style={{ backgroundImage: `url(${HERO_BG_IMAGE})` }}
            aria-hidden="true"
          />
          <div className="ed-hero-scrim" aria-hidden="true" />

          <div className="ed-hero-content">
            <div key={heroIdx} className="ed-hero-morph-wrap">
              <h1 className="ed-hero-title">
                <span>{currentHero.titlePrefix} </span>
                <span className="ed-serif-italic">{currentHero.titleItalic}</span>
                <br />
                <span>{currentHero.titleLine2}</span>
              </h1>
            </div>

            <div className="ed-hero-bottom">
              <p key={heroIdx} className="ed-hero-desc ed-hero-morph-wrap">{currentHero.subtitle}</p>
              <div className="ed-hero-cta-row">
                <button
                  type="button"
                  className="ed-hero-pill-btn"
                  onClick={() =>
                    document
                      .getElementById('courts-carousel')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                >
                  Đặt sân ngay
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 2. CURVED 3D COVERFLOW CAROUSEL OF 6 COURTS (98% KHỚP VIDEO 00:04–00:12) ===== */}
      <section className="ed-carousel-section" id="courts-carousel" aria-labelledby="ed-carousel-heading">
        <div className="ed-section-head" data-reveal="up">
          <span className="ed-eyebrow-pill">HỆ THỐNG 6 SÂN</span>
          <h2 id="ed-carousel-heading" className="ed-display-heading">
            Khám Phá <span className="ed-serif-italic">Những Sân</span>
            <br />
            <span className="ed-serif-italic">Thi Đấu</span> Nổi Bật
          </h2>
        </div>

        <div className="ed-coverflow-outer" data-reveal="scale" data-reveal-delay="120">
          <div className="ed-coverflow-stage" role="region" aria-label="Danh sách 6 sân cầu lông">
            {courtCards.map((court, idx) => {
              let diff = idx - activeCourtIdx;
              if (diff > 3) diff -= 6;
              if (diff < -3) diff += 6;
              const isCenter = diff === 0;
              const isHidden = Math.abs(diff) > 2;

              return (
                <article
                  key={court.courtId}
                  className={`ed-cf-card ${isCenter ? 'is-center' : ''}`}
                  data-offset={diff}
                  aria-hidden={isHidden}
                  onClick={() => {
                    if (isCenter) openCourtSheet(court.courtId);
                    else setActiveCourtIdx(idx);
                  }}
                >
                  <img src={court.image} alt={court.courtName} className="ed-cf-img" loading="lazy" />
                  <div className="ed-cf-scrim" aria-hidden="true" />

                  <div className="ed-cf-body">
                    <div className="ed-cf-title-row">
                      <h3 className="ed-cf-title">{court.courtName}</h3>
                      <span className="ed-cf-price-text">{formatMoney(court.startingPrice)}</span>
                    </div>
                    <div className="ed-cf-tags">
                      <span className="ed-cf-tag">{court.badge}</span>
                      <span className="ed-cf-tag is-green">
                        Còn {court.freeSlots}/{court.totalSlots} giờ
                      </span>
                    </div>
                    <p className="ed-cf-desc">{court.tagline}</p>
                    <button
                      type="button"
                      className="ed-cf-explore-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCenter) openCourtSheet(court.courtId);
                        else setActiveCourtIdx(idx);
                      }}
                    >
                      Khám phá
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="ed-carousel-footer" data-reveal="up" data-reveal-delay="180">
          <button
            type="button"
            className="ed-circle-nav-btn"
            aria-label="Sân trước"
            onClick={() => stepCarousel(-1)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <span className="ed-carousel-counter">
            Sân {activeCourtIdx + 1} / 6
          </span>
          <button
            type="button"
            className="ed-circle-nav-btn"
            aria-label="Sân tiếp theo"
            onClick={() => stepCarousel(1)}
          >
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* ===== 3. ABOUT BENTO GRID WITH INTERACTIVE TOGGLE & DOTTED STAT BARS (98% KHỚP VIDEO 00:20–00:24) ===== */}
      <section ref={bentoRef} className="ed-bento-section" id="about-sporthub" aria-labelledby="ed-about-heading">
        <div className="ed-bento-intro">
          <div data-reveal="up">
            <span className="ed-eyebrow-pill">VỀ SPORTHUB</span>
          </div>
          <p id="ed-about-heading" className="ed-bento-lead" data-reveal="up" data-reveal-delay="100">
            <strong>SportHub không chỉ là một cụm sân — đó là nhịp sống thể thao.</strong>{' '}
            <span>
              Từ mặt thảm giảm chấn chuẩn BWF đến hệ thống đặt lịch minh bạch và nhận sân bằng mã QR, mọi trải nghiệm đều được thiết kế gọn gàng cho từng trận cầu.
            </span>
          </p>
        </div>

        <div className="ed-bento-grid">
          {/* Card 1: Dark card with interactive Pro toggle */}
          <div className="ed-bento-card ed-bento-dark" data-reveal="up" data-reveal-delay="60">
            <div className="ed-bento-dark-top">
              <span className="ed-bento-toggle-label">
                {proPreviewOn ? 'Gói Pro ưu đãi' : 'Gói Thường'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={proPreviewOn}
                aria-label="Chuyển đổi xem quyền lợi Gói Pro và Gói Thường"
                className={`ed-toggle-switch ${proPreviewOn ? 'is-on' : ''}`}
                onClick={() => setProPreviewOn((v) => !v)}
              >
                <span className="ed-toggle-knob" />
              </button>
            </div>

            <div className="ed-bento-dark-body">
              {proPreviewOn ? (
                <p className="ed-bento-dark-copy">
                  Nâng cấp Gói Pro chỉ <strong>199.000đ / 30 ngày</strong>: giảm ngay còn{' '}
                  <strong>{formatMoney(pricingRange.proMin)}</strong> giờ thường &amp;{' '}
                  <strong>{formatMoney(pricingRange.proMax)}</strong> giờ cao điểm —{' '}
                  <span>tự do chọn khung giờ không bị chặn xen kẽ.</span>
                </p>
              ) : (
                <p className="ed-bento-dark-copy">
                  Đặt sân linh hoạt theo nhịp độ của bạn với{' '}
                  <strong>{formatMoney(pricingRange.regularMin)}</strong> giờ thường &amp;{' '}
                  <strong>{formatMoney(pricingRange.regularMax)}</strong> giờ cao điểm —{' '}
                  <span>cọc chỉ 20% qua mã QR, hủy trước 8 giờ hoàn 100%.</span>
                </p>
              )}
            </div>

            {proPreviewOn ? (
              <Link to="/pro" className="ed-bento-pill-btn">
                Khám phá Gói Pro
              </Link>
            ) : (
              <button
                type="button"
                className="ed-bento-pill-btn"
                onClick={() =>
                  document
                    .getElementById('courts-carousel')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              >
                Chọn sân ngay
              </button>
            )}
          </div>

          {/* Card 2: Full-bleed athlete photo with floating glass pill */}
          <div className="ed-bento-card ed-bento-photo" data-reveal="up" data-reveal-delay="180">
            <img src="/images/hero-court-banner.jpg" alt="Không gian thi đấu SportHub" loading="lazy" />
            <div className="ed-bento-photo-scrim" aria-hidden="true" />
            <span className="ed-bento-glass-pill">Dành cho lông thủ</span>
          </div>

          {/* Card 3: Light surface card with Dotted Stat Bars */}
          <div className="ed-bento-card ed-bento-stats" data-reveal="up" data-reveal-delay="300">
            <div>
              <div className="ed-bento-big-num">84+</div>
              <div className="ed-bento-big-sub">Ca giờ mỗi ngày</div>
              <p className="ed-bento-stats-desc">
                6 sân thảm Yonex tiêu chuẩn vận hành liên tục từ 08:00 đến 22:00, sẵn sàng cho mọi trận giao hữu và tập luyện.
              </p>
            </div>

            <div className="ed-dotted-list">
              {BENTO_METRICS.map((metric) => (
                <div key={metric.label} className="ed-dotted-row">
                  <span className="ed-dotted-label">{metric.label}</span>
                  <span className="ed-dotted-track" aria-hidden="true">
                    {Array.from({ length: metric.totalDots }).map((_, dotIdx) => (
                      <span
                        key={dotIdx}
                        className={`ed-dot ${bentoVisible && dotIdx < metric.filledDots ? 'is-filled' : ''}`}
                        style={{ transitionDelay: `${dotIdx * 28}ms` }}
                      />
                    ))}
                  </span>
                  <span className="ed-dotted-val">{metric.valueLabel}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===== 4. ROLLING STAT COUNTERS ROW (98% KHỚP VIDEO 00:22–00:24) ===== */}
      <section ref={statsRef} className="ed-counters-section" aria-label="Thông số nổi bật">
        <div className="ed-counters-grid">
          {ROLLING_STATS.map((stat, idx) => (
            <div
              key={stat.label}
              className="ed-counter-item"
              data-reveal="up"
              data-reveal-delay={String(idx * 90)}
            >
              <div className="ed-counter-value">
                <RollingCounter
                  target={stat.target}
                  suffix={stat.suffix}
                  active={statsVisible}
                  reducedMotion={reducedMotion}
                />
              </div>
              <div className="ed-counter-label">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ===== 5. SPLIT-PANEL COURT BOOKING DETAIL SHEET (98% KHỚP VIDEO 00:14–00:18) ===== */}
      {sheetCourtId !== null && (
        <div
          className="ed-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ed-sheet-title"
          onClick={() => setSheetCourtId(null)}
        >
          <div className="ed-sheet-stage" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ed-sheet-nav-btn is-prev"
              aria-label={prevSheetCourt ? `Sân trước (${prevSheetCourt.courtName})` : 'Sân trước'}
              title={prevSheetCourt ? `Sân trước (${prevSheetCourt.courtName})` : 'Sân trước'}
              onClick={() => stepSheetCourt(-1)}
            >
              <CaretLeft size={22} weight="bold" aria-hidden="true" />
            </button>

            <div className="ed-sheet-dialog">
              {/* Cột trái: Ảnh sân full-height + tên sân + pill giá (giống video 00:16) */}
              <div className="ed-sheet-left">
                <img
                  src={sheetVisual?.image ?? '/images/court-cluster.jpg'}
                  alt={activeSheetCourt?.courtName ?? `Sân ${sheetCourtId}`}
                />
                <div className="ed-sheet-left-scrim" aria-hidden="true" />
                <div className="ed-sheet-left-footer">
                  <span className="ed-sheet-left-brand">
                    {activeSheetCourt?.courtName ?? `Sân ${sheetCourtId}`}
                  </span>
                  <span className="ed-sheet-left-price">{formatMoney(basePrice)}</span>
                </div>
              </div>

              {/* Cột phải: Tiêu đề + Bộ chọn ngày & Lưới 4 màu BR-007 rộng rãi */}
              <div className="ed-sheet-right">
                <div className="ed-sheet-header">
                  <div>
                    <div className="ed-sheet-eyebrow">
                      {sheetVisual?.badge ?? 'DÃY A · CHUẨN BWF'}
                      {sheetCourtIndex >= 0 ? ` · ${sheetCourtIndex + 1}/${courtCards.length}` : ''}
                    </div>
                    <h2 id="ed-sheet-title" className="ed-sheet-display-title">
                      {activeSheetCourt?.courtName ?? `Sân ${sheetCourtId}`}{' '}
                      <span className="ed-serif-italic">{sheetVisual?.italicTag ?? 'Tiêu Chuẩn'}</span>
                    </h2>
                    <p className="ed-sheet-subtitle">{sheetVisual?.tagline ?? getCourtSubtitle(sheetCourtId)}</p>
                  </div>

                  <button
                    type="button"
                    className="ed-sheet-close"
                    aria-label="Đóng bảng đặt sân"
                    onClick={() => setSheetCourtId(null)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>

                {/* Chọn ngày + chú thích 4 màu BR-007 */}
                <div className="ed-sheet-controls">
                  <div className="ed-date-stepper-wrap" ref={calendarPopoverRef}>
                    <div className="ed-date-stepper">
                      <button
                        type="button"
                        className="ed-date-step-btn"
                        aria-label="Ngày trước"
                        disabled={sheetDate <= today}
                        onClick={() => changeSheetDate(clampIsoDate(addDays(sheetDate, -1), today, maxDate))}
                      >
                        <CaretLeft size={16} weight="bold" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`ed-date-display-btn ${calendarOpen ? 'is-open' : ''}`}
                        aria-expanded={calendarOpen}
                        aria-label="Mở lịch chọn ngày chơi"
                        onClick={() => {
                          const [y, m] = sheetDate.split('-').map(Number);
                          setCalendarViewMonth({ year: y, month: m - 1 });
                          setCalendarOpen((open) => !open);
                        }}
                      >
                        <span>{formatDate(sheetDate)}</span>
                        <CalendarBlank size={16} weight="bold" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="ed-date-step-btn"
                        aria-label="Ngày sau"
                        disabled={sheetDate >= maxDate}
                        onClick={() => changeSheetDate(clampIsoDate(addDays(sheetDate, 1), today, maxDate))}
                      >
                        <CaretRight size={16} weight="bold" aria-hidden="true" />
                      </button>
                    </div>

                  {calendarOpen && (
                    <div className="ed-cal-popover" role="dialog" aria-label="Chọn ngày trong 7 ngày tới">
                      <div className="ed-cal-head">
                        <span className="ed-cal-month-title">
                          Tháng {calendarViewMonth.month + 1} / {calendarViewMonth.year}
                        </span>
                        <div className="ed-cal-nav-group">
                          <button
                            type="button"
                            className="ed-cal-nav-btn"
                            aria-label="Tháng trước"
                            onClick={() => shiftCalendarMonth(-1)}
                          >
                            <CaretLeft size={15} weight="bold" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="ed-cal-nav-btn"
                            aria-label="Tháng sau"
                            onClick={() => shiftCalendarMonth(1)}
                          >
                            <CaretRight size={15} weight="bold" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="ed-cal-weekdays" aria-hidden="true">
                        <span>T2</span>
                        <span>T3</span>
                        <span>T4</span>
                        <span>T5</span>
                        <span>T6</span>
                        <span>T7</span>
                        <span>CN</span>
                      </div>

                      <div className="ed-cal-grid">
                        {calendarDays.map((day) => (
                          <button
                            key={day.iso}
                            type="button"
                            disabled={!day.isSelectable}
                            aria-pressed={day.isSelected}
                            aria-label={`Ngày ${formatDate(day.iso)}`}
                            className={`ed-cal-day ${
                              day.isSelected
                                ? 'is-selected'
                                : day.isSelectable
                                  ? 'is-available'
                                  : 'is-disabled'
                            } ${day.isToday ? 'is-today' : ''}`}
                            onClick={() => {
                              changeSheetDate(day.iso);
                              setCalendarOpen(false);
                            }}
                          >
                            {day.dayNum}
                          </button>
                        ))}
                      </div>

                      <div className="ed-cal-foot">
                        <span className="ed-cal-window-note">Mở đặt 7 ngày kế tiếp</span>
                        <button
                          type="button"
                          className="ed-cal-today-btn"
                          onClick={() => {
                            changeSheetDate(today);
                            setCalendarOpen(false);
                          }}
                        >
                          Hôm nay
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="ed-legend-bar is-compact" aria-label="Chú thích trạng thái">
                  <span className="ed-legend-item">
                    <i className="ed-swatch is-free" aria-hidden="true" />
                    <span>Trống</span>
                  </span>
                  <span className="ed-legend-item">
                    <i className="ed-swatch is-selected" aria-hidden="true" />
                    <span>Đang chọn</span>
                  </span>
                  <span className="ed-legend-item">
                    <i className="ed-swatch is-booked" aria-hidden="true" />
                    <span>Đã đặt</span>
                  </span>
                  <span className="ed-legend-item">
                    <i className="ed-swatch is-past" aria-hidden="true" />
                    <span>Quá giờ</span>
                  </span>
                </div>
              </div>

              {/* Lưới 4 cột khung giờ */}
              <div className={`ed-slot-grid-4 ${sheetLoading ? 'is-loading' : ''}`}>
                {(activeSheetCourt?.slots ?? []).map((slot) => {
                  const isSelected = sheetSelectedSet.has(slotKey(sheetCourtId, slot.hour));
                  const isOwnerOngoing =
                    user?.role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing;
                  const isDisabled =
                    (slot.status === 'PAST' && !isOwnerOngoing) ||
                    (slot.status === 'BOOKED' && user?.role !== 'OWNER');

                  const stateClass = isSelected
                    ? 'is-selected'
                    : slot.status === 'AVAILABLE' || isOwnerOngoing
                      ? 'is-free'
                      : slot.status === 'BOOKED'
                        ? 'is-booked'
                        : 'is-past';

                  const statusLabel = isSelected
                    ? 'Đang chọn'
                    : isOwnerOngoing
                      ? 'Đang diễn ra'
                      : slot.status === 'AVAILABLE'
                        ? slot.isPeak
                          ? 'Trống · Cao điểm'
                          : 'Trống'
                        : slot.status === 'BOOKED'
                          ? 'Đã đặt'
                          : 'Quá giờ';

                  const priceLabel =
                    isSelected || slot.status === 'AVAILABLE' || isOwnerOngoing
                      ? formatMoney(slot.price)
                      : '—';

                  return (
                    <button
                      key={slot.hour}
                      type="button"
                      className={`ed-slot-tile ${stateClass}`}
                      aria-pressed={isSelected}
                      aria-disabled={isDisabled || undefined}
                      aria-label={`${activeSheetCourt?.courtName ?? `Sân ${sheetCourtId}`}, ${pad2(slot.hour)}:00 - ${pad2(slot.hour + 1)}:00, ${statusLabel}, ${priceLabel}`}
                      onClick={() => activeSheetCourt && handleSheetSlotClick(activeSheetCourt, slot)}
                    >
                      <span className="ed-slot-tile-time">
                        {pad2(slot.hour)}:00 - {pad2(slot.hour + 1)}:00
                      </span>
                      <span className="ed-slot-tile-status">{statusLabel}</span>
                      <span className="ed-slot-tile-price">{priceLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Điểm dừng phần B — logic đặt sân & thanh toán QR (UC-04, UC-05) do thành viên A đảm nhận */}
              <div className="ed-sheet-cta-wrap">
                {(selectedByCourt.length > 1 || hasOtherCourtSelected) && (
                  <div className="ed-sheet-selected-courts" aria-label="Các sân đang chọn">
                    <span className="ed-sheet-selected-label">Đang chọn:</span>
                    <div className="ed-sheet-selected-chips">
                      {selectedByCourt.map((item) => (
                        <button
                          key={item.courtId}
                          type="button"
                          className={`ed-sheet-court-chip ${item.courtId === sheetCourtId ? 'is-active' : ''}`}
                          onClick={() => {
                            setSheetCourtId(item.courtId);
                            const idx = sheetCourtIds.indexOf(item.courtId);
                            if (idx >= 0) setActiveCourtIdx(idx);
                          }}
                        >
                          <span>{item.courtName}</span>
                          <span className="ed-sheet-court-chip-count">{item.count}h</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="ed-sheet-primary-btn"
                  onClick={() => {
                    if (sheetSelected.length > 0) {
                      const groups = groupSelectedByCourt(sheetSelected);
                      if (groups.some((g) => !g.isContiguous)) {
                        toast.show(`${SRS_ERRORS['E-SportHub-004']} (E-SportHub-004)`, 'warning');
                        return;
                      }
                      saveBookingDraft({
                        date: sheetDate,
                        payInFull: false,
                        slots: sheetSelected,
                      });
                    }

                    const params = new URLSearchParams();
                    params.set('date', sheetDate);
                    if (activeSheetCourt?.courtName) {
                      params.set('q', activeSheetCourt.courtName);
                    }
                    const target = `${routes.courts}?${params.toString()}`;

                    setSheetCourtId(null);

                    if (!user) {
                      openAuthModal('login', { redirectTo: target });
                      return;
                    }
                    if (user.role === 'OWNER') {
                      navigate(routes.ownerDispatch);
                      return;
                    }
                    navigate(target);
                  }}
                >
                  <CalendarBlank size={18} aria-hidden="true" />
                  <span>
                    {sheetSelected.length > 0
                      ? selectedByCourt.length > 1
                        ? `Đặt sân ngay (${selectedByCourt.length} sân · ${sheetSelected.length}h · ${formatMoney(sheetTotalPrice)})`
                        : `Đặt sân ngay (${sheetSelected.length}h · ${formatMoney(sheetTotalPrice)})`
                      : 'Đặt sân ngay'}
                  </span>
                </button>
              </div>
            </div>
            </div>

            <button
              type="button"
              className="ed-sheet-nav-btn is-next"
              aria-label={nextSheetCourt ? `Sân tiếp theo (${nextSheetCourt.courtName})` : 'Sân tiếp theo'}
              title={nextSheetCourt ? `Sân tiếp theo (${nextSheetCourt.courtName})` : 'Sân tiếp theo'}
              onClick={() => stepSheetCourt(1)}
            >
              <CaretRight size={22} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
