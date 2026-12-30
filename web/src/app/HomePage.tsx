import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sharedScheduleApi as scheduleApi } from '../lib/mappers';
import type { CourtScheduleDto, PriceRuleDto } from '../lib/types';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../shared/Feedback';
import {
  IconArrowRight,
  IconChevronRight,
  IconMapPin,
  IconMegaphone,
  IconRacket,
  IconSearch,
  IconTrophy,
} from '../shared/Icons';
import { Button, useLiveToday } from '../shared/ui';
import { addDays, formatMoney } from '../lib/format';

type CategoryKey = 'all' | 'technique' | 'event' | 'gear' | 'tournament';

interface Article {
  id: string;
  category: Exclude<CategoryKey, 'all'>;
  categoryLabel: string;
  tagTone: 'green' | 'blue' | 'amber' | 'rose';
  title: string;
  excerpt: string;
  content: string[];
  image: string;
  fallbackSvg: string;
  readTime: string;
}

const makeFallbackSvg = (bg1: string, bg2: string, emoji: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="320" height="320" fill="url(#g)"/>
      <circle cx="245" cy="75" r="90" fill="rgba(255,255,255,0.08)"/>
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="86">${emoji}</text>
    </svg>`
  )}`;

const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'technique', label: 'Kỹ thuật cầu lông' },
  { key: 'event', label: 'Sự kiện sân bãi' },
  { key: 'gear', label: 'Cẩm nang trang bị' },
  { key: 'tournament', label: 'Tin tức giải đấu' },
];

const ARTICLES: Article[] = [
  {
    id: 'holiday-booking-tips',
    category: 'event',
    categoryLabel: 'Sự kiện sân bãi',
    tagTone: 'green',
    title: 'Lưu ý ấm áp khi đặt sân dịp nghỉ lễ',
    excerpt:
      'Khung giờ tối dịp lễ thường cao điểm, khuyến nghị chọn trước sân và khung giờ, nếu cần hủy vui lòng thao tác trước 8 giờ.',
    content: [
      'Trong các dịp nghỉ lễ và cuối tuần, khung giờ vàng 17:00 – 21:00 tại 6 sân tiêu chuẩn thường kín chỗ sớm hơn thường lệ từ 3–5 ngày.',
      'Khuyến nghị người chơi chủ động tra cứu lịch sân trực tuyến và đặt giữ khung giờ phù hợp. Nếu kế hoạch thay đổi, bạn có thể hủy trực tiếp trên mục "Đơn của tôi": hủy trước giờ chơi từ 8 tiếng trở lên được hoàn 100% chi phí.',
      'Đừng quên đến sân trong cửa sổ nhận sân (±15 phút quanh giờ bắt đầu) và xuất trình mã QR hoặc mã Check-in 6 chữ số tại quầy lễ tân để nhận sân nhanh chóng.',
    ],
    image:
      'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=82',
    fallbackSvg: makeFallbackSvg('#e6f8f0', '#9ee6c5', '🏸'),
    readTime: '2 phút đọc',
  },
  {
    id: 'four-corner-footwork',
    category: 'technique',
    categoryLabel: 'Kỹ thuật cầu lông',
    tagTone: 'blue',
    title: 'Bí quyết bộ pháp di chuyển 4 góc sân mượt mà',
    excerpt:
      'Nắm vững bước đệm tách nhịp (Split-step) giúp bạn phản xạ nhanh hơn 0.3 giây trước những pha bỏ nhỏ và phông cầu sâu.',
    content: [
      'Bộ pháp (Footwork) chiếm tới 60% hiệu quả thi đấu cầu lông phong trào lẫn chuyên nghiệp. Bí quyết quan trọng nhất chính là nhịp hạ trọng tâm Split-step ngay thời điểm đối phương chạm cầu.',
      'Khi thực hiện bước đệm tách nhịp đúng thời điểm, cơ đùi và cổ chân của bạn ở trạng thái đàn hồi sẵn sàng bứt tốc về cả 4 góc sân mà không bị khựng đà.',
      'Hãy dành 10 phút khởi động đầu buổi tập với bài chạy 4 góc không cầu để hình thành phản xạ tự nhiên và hạn chế chấn thương cổ chân.',
    ],
    image: '/images/hero-player.png',
    fallbackSvg: makeFallbackSvg('#0f1f33', '#1d4ed8', '⚡'),
    readTime: '3 phút đọc',
  },
  {
    id: 'string-tension-guide',
    category: 'gear',
    categoryLabel: 'Cẩm nang trang bị',
    tagTone: 'amber',
    title: 'Chọn mức căng cước phù hợp cho từng lối đánh',
    excerpt:
      'Không phải càng căng cao càng mạnh! Tìm hiểu sự khác biệt giữa mức 10.5kg và 11.5kg để bảo vệ cổ tay và tối ưu lực cầu.',
    content: [
      'Nhiều người mới chơi thường lầm tưởng đan lưới càng căng thì đập cầu càng uy lực. Thực tế, mức căng cao thu nhỏ vùng điểm ngọt (sweet spot) và đòi hỏi lực phát cổ tay rất nhanh.',
      'Mức 9.5kg – 10.5kg mang lại độ trợ lực tuyệt vời cho người mới và người chơi phong trào thiên về điều cầu, phông cầu cuối sân nhẹ nhàng.',
      'Mức 11kg – 12kg phù hợp với người chơi đã có kỹ thuật phát lực chuẩn, thích cảm giác mặt vợt đanh, kiểm soát cầu trên lưới chính xác.',
    ],
    image:
      'https://images.unsplash.com/photo-1613918431703-aa50889e3be9?auto=format&fit=crop&w=900&q=82',
    fallbackSvg: makeFallbackSvg('#2d2418', '#d97706', '🎯'),
    readTime: '3 phút đọc',
  },
  {
    id: 'winter-cup-tournament',
    category: 'tournament',
    categoryLabel: 'Tin tức giải đấu',
    tagTone: 'rose',
    title: 'Giải Cầu Lông Tứ Hùng Cúp Tinh Hoa Mùa Đông',
    excerpt:
      'Tổng giải thưởng hơn 50 triệu đồng cùng nhiều phần quà hiện vật hấp dẫn dành cho nội dung đôi nam và đôi nam nữ phong trào.',
    content: [
      'Giải Cầu Lông Tứ Hùng Cúp Tinh Hoa chính thức mở cổng đăng ký dành cho các câu lạc bộ và người chơi phong trào trên toàn hệ thống sân SportHub.',
      'Các vận động viên thi đấu trên cụm 6 sân thảm BWF tiêu chuẩn với hệ thống đèn LED chống chói mới nâng cấp và tổ trọng tài chuyên môn.',
      'Hội viên hạng PRO được ưu tiên giữ suất đăng ký sớm và tặng kèm bộ quấn cán + ống cầu tập luyện trước ngày khởi tranh.',
    ],
    image:
      'https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?auto=format&fit=crop&w=900&q=82',
    fallbackSvg: makeFallbackSvg('#4c111b', '#f97316', '🏆'),
    readTime: '2 phút đọc',
  },
  {
    id: 'warmup-routine',
    category: 'technique',
    categoryLabel: 'Kỹ thuật cầu lông',
    tagTone: 'blue',
    title: '5 bài xoay khớp vai & cổ tay bắt buộc trước giờ vào sân',
    excerpt:
      'Chỉ 7 phút làm nóng đúng cách giúp tăng biên độ vung vợt khi smash và phòng ngừa đau khớp vai hiệu quả.',
    content: [
      'Khớp vai và cổ tay chịu tải lớn nhất trong các pha đập cầu và tạt cầu tốc độ cao. Trước khi cầm vợt, hãy xoay kỹ khớp vai, khuỷu tay, cổ tay và cổ chân.',
      'Sau đó thực hiện 3–5 phút đánh cầu nhẹ nửa sân để cơ thể làm quen cảm giác không gian và ánh sáng sân.',
    ],
    image:
      'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=900&q=82',
    fallbackSvg: makeFallbackSvg('#102a43', '#2563eb', '🔥'),
    readTime: '2 phút đọc',
  },
  {
    id: 'pro-member-perks',
    category: 'event',
    categoryLabel: 'Sự kiện sân bãi',
    tagTone: 'green',
    title: 'Đặc quyền Gói Pro: Chỉ 50.000đ/giờ thường & 80.000đ/giờ cao điểm',
    excerpt:
      'Tự do chọn khung giờ linh hoạt không bị giới hạn quy tắc cách 1 giờ trống, tiết kiệm chi phí ngay từ buổi chơi thứ 3.',
    content: [
      'Khi nâng cấp Gói Pro (199.000đ / 30 ngày), hệ thống tự động áp dụng mức giá ưu đãi 50.000đ/giờ thường và 80.000đ/giờ cao điểm (17:00 – 21:00).',
      'Đặc biệt, hội viên Pro được mở khóa quyền đặt khung giờ linh hoạt trên cùng một sân mà không bị ràng buộc quy tắc xen kẽ 1 giờ của Gói Thường.',
    ],
    image:
      'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=82',
    fallbackSvg: makeFallbackSvg('#064e3b', '#10b981', '💳'),
    readTime: '2 phút đọc',
  },
];

type CourtBadgeStatus = 'free' | 'busy' | 'booked';

const DEFAULT_COURT_CARDS: {
  id: number;
  title: string;
  queryName: string;
  image: string;
  fallbackStatus: CourtBadgeStatus;
}[] = [
  { id: 1, title: 'Sân 1 - Yonex 4.5mm', queryName: 'Sân 1', image: '/images/court-cluster.jpg', fallbackStatus: 'free' },
  { id: 2, title: 'Sân 2', queryName: 'Sân 2', image: '/images/hero-court-banner.jpg', fallbackStatus: 'busy' },
  { id: 3, title: 'Sân 3', queryName: 'Sân 3', image: '/images/court-cluster.jpg', fallbackStatus: 'free' },
  { id: 4, title: 'Sân 4', queryName: 'Sân 4', image: '/images/hero-court-banner.jpg', fallbackStatus: 'free' },
  { id: 5, title: 'Sân 5', queryName: 'Sân 5', image: '/images/court-cluster.jpg', fallbackStatus: 'free' },
  { id: 6, title: 'Sân 6', queryName: 'Sân 6', image: '/images/hero-court-banner.jpg', fallbackStatus: 'booked' },
];

const COURT_BADGE_META: Record<CourtBadgeStatus, { label: string; className: string }> = {
  free: { label: 'Đang trống', className: 'is-free' },
  busy: { label: 'Đang có khách', className: 'is-busy' },
  booked: { label: 'Đã đặt trước', className: 'is-booked' },
};

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const today = useLiveToday();

  const [category, setCategory] = useState<CategoryKey>('all');
  const [expandedFeed, setExpandedFeed] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [courtChoice, setCourtChoice] = useState('all');
  const [dateChoice, setDateChoice] = useState<'today_default' | 'today' | 'tomorrow'>('today_default');
  const [periodChoice, setPeriodChoice] = useState('all');
  const [todayCourts, setTodayCourts] = useState<CourtScheduleDto[]>([]);
  const [priceRules, setPriceRules] = useState<PriceRuleDto[]>([]);

  useEffect(() => {
    document.documentElement.classList.add('home-no-scrollbar');
    document.body.classList.add('home-no-scrollbar');
    return () => {
      document.documentElement.classList.remove('home-no-scrollbar');
      document.body.classList.remove('home-no-scrollbar');
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([scheduleApi.schedule(today), scheduleApi.priceRules()])
      .then(([sched, rules]) => {
        if (!active) return;
        setTodayCourts(sched.courts);
        setPriceRules(rules);
      })
      .catch(() => {
        // Giữ dữ liệu mặc định theo cấu hình chuẩn SRS nếu không tải được
      });
    return () => {
      active = false;
    };
  }, [today]);

  // Cơ cấu giá chuẩn theo tài liệu TỔNG (file 01 mục 4): Thường 80.000đ - 120.000đ; Pro 50.000đ - 80.000đ
  const pricingRange = useMemo(() => {
    const regularMin = priceRules.length > 0 ? Math.min(...priceRules.map((r) => r.regularPrice)) : 80_000;
    const regularMax = priceRules.length > 0 ? Math.max(...priceRules.map((r) => r.regularPrice)) : 120_000;
    const proMin = priceRules.length > 0 ? Math.min(...priceRules.map((r) => r.proPrice)) : 50_000;
    const proMax = priceRules.length > 0 ? Math.max(...priceRules.map((r) => r.proPrice)) : 80_000;
    return { regularMin, regularMax, proMin, proMax };
  }, [priceRules]);

  const courtShowcase = useMemo(() => {
    return DEFAULT_COURT_CARDS.map((card) => {
      const live = todayCourts.find((c) => c.courtId === card.id);
      let status: CourtBadgeStatus = card.fallbackStatus;
      if (live) {
        const hasOngoingBooked = live.slots.some((s) => s.status === 'BOOKED' && s.isOngoing);
        const hasBooked = live.slots.some((s) => s.status === 'BOOKED');
        const hasAvailable = live.slots.some((s) => s.status === 'AVAILABLE');
        if (hasOngoingBooked) status = 'busy';
        else if (hasBooked && !hasAvailable) status = 'booked';
        else if (hasBooked) status = 'booked';
        else status = 'free';
      }
      return {
        ...card,
        title: card.id === 1 ? `${live?.courtName ?? 'Sân 1'} - Yonex 4.5mm` : live?.courtName ?? card.title,
        queryName: live?.courtName ?? card.queryName,
        status,
      };
    });
  }, [todayCourts]);

  const searchAvailability = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (courtChoice !== 'all') params.set('q', courtChoice);
    params.set('date', dateChoice === 'tomorrow' ? addDays(today, 1) : today);
    if (periodChoice !== 'all') params.set('period', periodChoice);
    navigate(`/courts?${params.toString()}`);
  };

  const filteredArticles = useMemo(() => {
    const base = category === 'all' ? ARTICLES : ARTICLES.filter((a) => a.category === category);
    return expandedFeed || category !== 'all' ? base : base.slice(0, 4);
  }, [category, expandedFeed]);

  return (
    <div className="home-stack home-page">
      <section className="home-hero" aria-label="Giới thiệu SportHub">
        <div className="container home-hero-inner">
          <div className="home-hero-copy">
            <span className="home-eyebrow">
              <IconRacket width={15} height={15} />
              <span>PLAY BADMINTON · CƠ SỞ 6 SÂN TIÊU CHUẨN</span>
            </span>
            <h1>Giữ trọn đam mê,<br />ở lại trên sân</h1>
            <p className="home-hero-lead">Đặt sân dễ dàng · Vung vợt hết mình</p>
            <p className="home-hero-description">
              Cơ sở duy nhất gồm 6 sân thảm Yonex tiêu chuẩn thi đấu, đầy đủ tiện ích
              sảnh chờ, quầy thu ngân và bãi đỗ xe rộng rãi.
            </p>
            <div className="home-feature-pills">
              <span><IconRacket width={16} height={16} /> 6 Sân thi đấu</span>
              <span><IconMapPin width={16} height={16} /> 1 Cơ sở duy nhất</span>
              <span className="home-trophy"><IconTrophy width={16} height={16} /> Thảm Yonex chuẩn</span>
            </div>
            <Link to="/courts" className="hero-cta">
              <span>Đặt sân ngay</span>
              <IconChevronRight width={16} height={16} />
            </Link>
          </div>

          <form className="home-booking-card" onSubmit={searchAvailability}>
            <h2>TÌM &amp; ĐẶT SÂN</h2>

            <div className="home-booking-field">
              <label htmlFor="home-court-choice">Chọn sân đấu</label>
              <select
                id="home-court-choice"
                value={courtChoice}
                onChange={(e) => setCourtChoice(e.target.value)}
              >
                <option value="all">Tất cả 6 sân (Sân 1 - Sân 6)</option>
                {[1, 2, 3, 4, 5, 6].map((court) => (
                  <option key={court} value={`Sân ${court}`}>Sân {court}</option>
                ))}
              </select>
            </div>

            <div className="home-booking-field">
              <label htmlFor="home-date-choice">Ngày chơi</label>
              <select
                id="home-date-choice"
                value={dateChoice}
                onChange={(e) => setDateChoice(e.target.value as 'today_default' | 'today' | 'tomorrow')}
              >
                <option value="today_default">Hôm nay / Ngày mai</option>
                <option value="today">Hôm nay</option>
                <option value="tomorrow">Ngày mai</option>
              </select>
            </div>

            <div className="home-booking-field">
              <label htmlFor="home-period-choice">Khung giờ mong muốn</label>
              <select
                id="home-period-choice"
                value={periodChoice}
                onChange={(e) => setPeriodChoice(e.target.value)}
              >
                <option value="all">Tất cả khung giờ</option>
                <option value="morning">Buổi sáng · 08:00–12:00</option>
                <option value="afternoon">Buổi chiều · 12:00–17:00</option>
                <option value="evening">Buổi tối · 17:00–22:00</option>
              </select>
            </div>

            <button className="home-booking-submit" type="submit">
              <IconSearch width={16} height={16} />
              <span>Tìm lịch trống &amp; Đặt ngay</span>
            </button>
          </form>
        </div>

        <button
          type="button"
          className="hero-scroll-hint"
          aria-label="Cuộn xuống xem Thông báo và Nhịp sống cầu lông"
          onClick={() =>
            document.getElementById('home-notice')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        >
          <svg
            className="hero-scroll-arrow"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <polyline points="6 13 12 19 18 13" />
          </svg>
        </button>
      </section>

      {/* Thanh Thông báo */}
      <button
        type="button"
        id="home-notice"
        className="notice-bar"
        onClick={() => setNoticeOpen(true)}
        aria-label="Xem chi tiết thông báo bảo trì"
      >
        <span className="notice-pill">
          <IconMegaphone />
          <span>Thông báo:</span>
        </span>
        <span className="notice-text">
          Thông báo bảo trì định kỳ thiết bị thảm sân &amp; hệ thống đèn LED tại các cụm sân
        </span>
        <span className="notice-arrow">
          <IconChevronRight />
        </span>
      </button>

      {/* Hệ thống 6 sân thi đấu — cơ cấu giá chuẩn file TỔNG (80k–120k Thường · 50k–80k Pro) */}
      <section className="court-showcase-section" id="courts-overview" aria-labelledby="courts-overview-heading">
        <div className="court-showcase-header">
          <span className="court-showcase-eyebrow">HỆ THỐNG 6 SÂN TIÊU CHUẨN</span>
          <h2 id="courts-overview-heading" className="court-showcase-title">Hệ thống 6 sân thi đấu</h2>
          <p className="court-showcase-subtitle">
            Thảm Yonex 4.5mm · Đèn LED chống chói · Sẵn sàng đón lông thủ
          </p>
        </div>

        <div className="court-showcase-grid">
          {courtShowcase.map((court) => {
            const badge = COURT_BADGE_META[court.status];
            const isProUser = user?.tier === 'PRO';
            return (
              <article key={court.id} className="court-showcase-card">
                <div className="court-showcase-thumb">
                  <img src={court.image} alt={court.title} loading="lazy" />
                  <span className={`court-status-pill ${badge.className}`}>
                    <span className="court-status-dot" aria-hidden="true" />
                    <span>{badge.label}</span>
                  </span>
                </div>

                <div className="court-showcase-body">
                  <h3 className="court-showcase-name">{court.title}</h3>
                  <div className="court-showcase-price">
                    {isProUser
                      ? `${formatMoney(pricingRange.proMin)} – ${formatMoney(pricingRange.proMax)} / giờ`
                      : `${formatMoney(pricingRange.regularMin)} – ${formatMoney(pricingRange.regularMax)} / giờ`}
                  </div>
                  <div className="court-showcase-price-sub">
                    {isProUser
                      ? `Đang áp dụng Gói Pro (Thường: ${formatMoney(pricingRange.regularMin)} – ${formatMoney(pricingRange.regularMax)})`
                      : `Gói Pro: ${formatMoney(pricingRange.proMin)} – ${formatMoney(pricingRange.proMax)} / giờ`}
                  </div>
                  <Link
                    to={`/courts?q=${encodeURIComponent(court.queryName)}&date=${today}`}
                    className="court-showcase-cta"
                  >
                    Đặt ngay
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Chuyên mục Nhịp sống cầu lông */}
      <section className="feed-section" id="news" aria-labelledby="feed-heading">
        <div className="feed-header">
          <div>
            <h2 id="feed-heading" className="feed-title">Nhịp sống cầu lông</h2>
            <p className="feed-subtitle">Kỹ thuật, tin tức &amp; nguồn cảm hứng mỗi ngày</p>
          </div>
          <button
            type="button"
            className="feed-more-btn"
            onClick={() => {
              setCategory('all');
              setExpandedFeed((prev) => !prev);
            }}
          >
            <span>{expandedFeed ? 'Thu gọn' : 'Xem thêm'}</span>
            <IconArrowRight width={16} height={16} />
          </button>
        </div>

        <div className="category-pills" role="tablist" aria-label="Danh mục bài viết">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={category === c.key}
              className={`category-pill ${category === c.key ? 'active' : ''}`}
              onClick={() => setCategory(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="article-grid">
          {filteredArticles.map((article) => (
            <article
              key={article.id}
              className="article-card"
              onClick={() => setSelectedArticle(article)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedArticle(article);
                }
              }}
            >
              <div className="article-thumb">
                <img
                  src={article.image}
                  alt={article.title}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = article.fallbackSvg;
                  }}
                />
              </div>
              <div className="article-body">
                <div className="article-meta">
                  <span className={`article-tag article-tag-${article.tagTone}`}>
                    {article.categoryLabel}
                  </span>
                  <span className="article-read-time">{article.readTime}</span>
                </div>
                <h3 className="article-heading">{article.title}</h3>
                <p className="article-excerpt">{article.excerpt}</p>
                <span className="article-read-more">
                  <span>Đọc chi tiết</span>
                  <IconArrowRight width={15} height={15} />
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Modal chi tiết Thông báo */}
      <Modal
        open={noticeOpen}
        title="Thông báo vận hành cụm sân"
        onClose={() => setNoticeOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setNoticeOpen(false)}>Đóng</Button>
            <Button
              onClick={() => {
                setNoticeOpen(false);
                navigate('/courts');
              }}
            >
              Xem lịch sân trống
            </Button>
          </>
        }
      >
        <div className="stack">
          <p>
            <strong>SportHub</strong> tiến hành kiểm tra, vệ sinh thảm BWF tiêu chuẩn và cân chỉnh
            hệ thống đèn LED chống chói định kỳ vào khung giờ <strong>00:00 – 05:30 sáng Thứ Ba hằng tuần</strong>
            (ngoài khung giờ hoạt động của khách hàng).
          </p>
          <p className="muted small">
            Toàn bộ các khung giờ mở cửa từ 08:00 – 22:00 tại 6 sân vẫn hoạt động bình thường. Mọi thắc mắc vui lòng
            liên hệ CSKH trực tuyến hoặc hotline 1900 6868.
          </p>
        </div>
      </Modal>

      {/* Modal đọc bài viết */}
      <Modal
        open={!!selectedArticle}
        title={selectedArticle?.categoryLabel ?? 'Chi tiết bài viết'}
        onClose={() => setSelectedArticle(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setSelectedArticle(null)}>Đóng</Button>
            <Button
              onClick={() => {
                setSelectedArticle(null);
                navigate('/courts');
              }}
            >
              Đặt sân tập ngay
            </Button>
          </>
        }
      >
        {selectedArticle && (
          <div className="stack">
            <div>
              <span className={`article-tag article-tag-${selectedArticle.tagTone}`}>
                {selectedArticle.categoryLabel} · {selectedArticle.readTime}
              </span>
              <h2 style={{ marginTop: 10, marginBottom: 4 }}>{selectedArticle.title}</h2>
            </div>
            {selectedArticle.content.map((para, idx) => (
              <p key={idx} style={{ margin: 0, color: '#374151' }}>{para}</p>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
