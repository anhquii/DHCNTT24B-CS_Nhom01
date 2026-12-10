import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bookingApi } from '../api/services';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../components/Feedback';
import {
  IconChevronRight,
  IconCourtGrid,
  IconHeadset,
  IconMegaphone,
  IconMemberCard,
  IconOrderTicket,
} from '../components/Icons';
import { Button } from '../components/ui';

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

const HERO_FALLBACK = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520" viewBox="0 0 900 520">
    <defs>
      <radialGradient id="rg" cx="65%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#1d3b34"/>
        <stop offset="55%" stop-color="#0d1b28"/>
        <stop offset="100%" stop-color="#070d14"/>
      </radialGradient>
    </defs>
    <rect width="900" height="520" fill="url(#rg)"/>
    <g stroke="rgba(25,216,127,0.22)" stroke-width="2" fill="none">
      <rect x="440" y="70" width="360" height="380" rx="12"/>
      <line x1="620" y1="70" x2="620" y2="450"/>
      <line x1="440" y1="260" x2="800" y2="260"/>
    </g>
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
      'Đừng quên đến sân trước 15–30 phút và xuất trình mã QR hoặc mã Check-in 6 chữ số tại quầy lễ tân để nhận sân nhanh chóng.',
    ],
    image:
      'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=480&q=80',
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
      'https://images.unsplash.com/photo-1613918431703-aa50889e3be9?auto=format&fit=crop&w=480&q=80',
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
      'Giải Cầu Lông Tứ Hùng Cúp Tinh Hoa chính thức mở cổng đăng ký dành cho các câu lạc bộ và người chơi phong trào trên toàn hệ thống sân Thời Gian Cầu Lông.',
      'Các vận động viên thi đấu trên cụm 6 sân thảm BWF tiêu chuẩn với hệ thống đèn LED chống chói mới nâng cấp và tổ trọng tài chuyên môn.',
      'Hội viên hạng PRO được ưu tiên giữ suất đăng ký sớm và tặng kèm bộ quấn cán + ống cầu tập luyện trước ngày khởi tranh.',
    ],
    image:
      'https://images.unsplash.com/photo-1521537634581-0dced2fee2ef?auto=format&fit=crop&w=480&q=80',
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
      'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=480&q=80',
    fallbackSvg: makeFallbackSvg('#102a43', '#2563eb', '🔥'),
    readTime: '2 phút đọc',
  },
  {
    id: 'pro-member-perks',
    category: 'event',
    categoryLabel: 'Sự kiện sân bãi',
    tagTone: 'green',
    title: 'Đặc quyền Thẻ Hội Viên Pro: Giảm ngay 20% mọi khung giờ',
    excerpt:
      'Tự do chọn khung giờ linh hoạt không bị giới hạn quy tắc cách 1 giờ trống, tiết kiệm chi phí ngay từ buổi chơi thứ 3.',
    content: [
      'Khi nâng cấp Thẻ Hội Viên Pro, hệ thống tự động áp dụng mức giảm 20% trực tiếp trên cả khung giờ thường lẫn khung giờ cao điểm.',
      'Đặc biệt, hội viên Pro được mở khóa quyền đặt khung giờ linh hoạt trên cùng một sân mà không bị ràng buộc quy tắc xen kẽ 1 giờ của hạng Thường.',
    ],
    image:
      'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=480&q=80',
    fallbackSvg: makeFallbackSvg('#064e3b', '#10b981', '💳'),
    readTime: '2 phút đọc',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [category, setCategory] = useState<CategoryKey>('all');
  const [expandedFeed, setExpandedFeed] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [upcomingCount, setUpcomingCount] = useState<number>(2);

  useEffect(() => {
    if (!user) {
      setUpcomingCount(2);
      return;
    }
    let active = true;
    bookingApi
      .list('upcoming')
      .then((list) => {
        if (active) setUpcomingCount(list.length);
      })
      .catch(() => {
        if (active) setUpcomingCount(0);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const filteredArticles = useMemo(() => {
    const base = category === 'all' ? ARTICLES : ARTICLES.filter((a) => a.category === category);
    return expandedFeed || category !== 'all' ? base : base.slice(0, 4);
  }, [category, expandedFeed]);

  return (
    <div className="home-stack">
      {/* Hero Banner */}
      <section className="hero-banner" aria-label="Giới thiệu Thời Gian Cầu Lông">
        <div className="hero-bg-media" aria-hidden>
          <img
            src="/images/hero-player.png"
            alt=""
            className="hero-player-img"
            onError={(e) => {
              e.currentTarget.src = HERO_FALLBACK;
            }}
          />
        </div>
        <div className="hero-overlay" aria-hidden />
        <div className="hero-court-glow" aria-hidden />

        <div className="hero-content">
          <span className="hero-eyebrow">PLAY BADMINTON</span>
          <h1 className="hero-title">
            Giữ trọn đam mê,
            <br />
            ở lại trên sân
          </h1>
          <p className="hero-subtitle">Đặt sân dễ dàng · Vung vợt hết mình</p>
          <Link to="/courts" className="hero-cta">
            <span>Đặt sân ngay</span>
            <IconChevronRight width={17} height={17} />
          </Link>
        </div>
      </section>

      {/* 4 Thẻ thao tác nhanh */}
      <section className="quick-grid" aria-label="Lối tắt dịch vụ">
        <Link to="/courts" className="quick-card">
          <span className="quick-icon quick-icon-green">
            <IconCourtGrid width={25} height={25} />
          </span>
          <span className="quick-label">Đặt sân</span>
        </Link>

        <Link to="/my-bookings" className="quick-card">
          {upcomingCount > 0 && (
            <span className="quick-badge" aria-label={`${upcomingCount} đơn sắp tới`}>
              {upcomingCount}
            </span>
          )}
          <span className="quick-icon quick-icon-amber">
            <IconOrderTicket width={25} height={25} />
          </span>
          <span className="quick-label">Đơn của tôi</span>
        </Link>

        <Link to="/pro" className="quick-card">
          <span className="quick-icon quick-icon-blue">
            <IconMemberCard width={25} height={25} />
          </span>
          <span className="quick-label">Thẻ hội viên</span>
        </Link>

        <Link to="/support" className="quick-card">
          <span className="quick-icon quick-icon-purple">
            <IconHeadset width={25} height={25} />
          </span>
          <span className="quick-label">CSKH trực tuyến</span>
        </Link>
      </section>

      {/* Thanh Thông báo */}
      <button
        type="button"
        className="notice-bar"
        onClick={() => setNoticeOpen(true)}
        aria-label="Xem chi tiết thông báo bảo trì"
      >
        <span className="notice-pill">
          <IconMegaphone />
          <span>Thông báo</span>
        </span>
        <span className="notice-text">
          Thông báo bảo trì định kỳ thiết bị thảm sân &amp; hệ thống đèn LED tại các cụm sân
        </span>
        <span className="notice-arrow">
          <IconChevronRight />
        </span>
      </button>

      {/* Chuyên mục Nhịp sống cầu lông */}
      <section className="feed-section" aria-labelledby="feed-heading">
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
            <IconChevronRight width={15} height={15} />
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
                <span className={`article-tag article-tag-${article.tagTone}`}>
                  {article.categoryLabel}
                </span>
                <h3 className="article-heading">{article.title}</h3>
                <p className="article-excerpt">{article.excerpt}</p>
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
            <strong>Thời Gian Cầu Lông</strong> tiến hành kiểm tra, vệ sinh thảm BWF tiêu chuẩn và cân chỉnh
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
