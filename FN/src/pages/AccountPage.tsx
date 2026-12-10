import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  IconCourtGrid,
  IconHeadset,
  IconMemberCard,
  IconOrderTicket,
} from '../components/Icons';
import { Button, StatusBadge } from '../components/ui';
import { formatDateTime } from '../utils/format';

export function AccountPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    signOut();
    navigate('/');
  };

  if (!user) {
    return (
      <div className="stack">
        <div className="account-hero">
          <div>
            <span className="hero-eyebrow" style={{ marginBottom: 6 }}>THỜI GIAN CẦU LÔNG</span>
            <h1 style={{ color: '#fff', marginBottom: 6 }}>Tài khoản hội viên</h1>
            <p style={{ color: 'rgba(255,255,255,0.78)', margin: 0 }}>
              Quản lý đơn đặt sân, nhận mã QR Check-in và kích hoạt đặc quyền Thẻ hội viên Pro.
            </p>
          </div>
        </div>

        <div className="account-grid">
          <Link to="/courts" className="card" style={{ color: 'inherit' }}>
            <span className="quick-icon quick-icon-green" style={{ marginBottom: 12 }}>
              <IconCourtGrid width={24} height={24} />
            </span>
            <h3>Tra cứu lịch 6 sân</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Xem trực tiếp tình trạng sân trống và bảng giá giờ thường / cao điểm mà không cần đăng nhập.
            </p>
          </Link>

          <Link to="/pro" className="card" style={{ color: 'inherit' }}>
            <span className="quick-icon quick-icon-blue" style={{ marginBottom: 12 }}>
              <IconMemberCard width={24} height={24} />
            </span>
            <h3>Khám phá Thẻ hội viên Pro</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Giảm ngay 20% toàn bộ khung giờ đặt sân và đặt lịch linh hoạt không giới hạn.
            </p>
          </Link>

          <Link to="/support" className="card" style={{ color: 'inherit' }}>
            <span className="quick-icon quick-icon-purple" style={{ marginBottom: 12 }}>
              <IconHeadset width={24} height={24} />
            </span>
            <h3>CSKH trực tuyến</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Tư vấn đặt sân cố định cho câu lạc bộ, giải đáp chính sách hoàn tiền &amp; nhận sân.
            </p>
          </Link>
        </div>
      </div>
    );
  }

  const initials = user.fullName
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="stack">
      <div className="account-hero">
        <div className="account-user">
          <div className="account-avatar" aria-hidden>{initials || 'TV'}</div>
          <div>
            <div className="row-gap" style={{ marginBottom: 4 }}>
              <h1 style={{ color: '#fff', margin: 0 }}>{user.fullName}</h1>
              <StatusBadge status={user.tier} />
            </div>
            <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.92rem' }}>
              {user.phone} · {user.email}
            </div>
            {user.tier === 'PRO' && user.proExpiresAtUtc && (
              <div style={{ color: '#34d399', fontSize: '0.84rem', marginTop: 4 }}>
                Hiệu lực hội viên Pro đến {formatDateTime(user.proExpiresAtUtc)}
              </div>
            )}
          </div>
        </div>

        <div className="row-gap">
          <Link to="/pro" className="btn btn-primary">
            {user.tier === 'PRO' ? 'Gia hạn Thẻ Pro' : 'Nâng cấp Thẻ Pro (-20%)'}
          </Link>
          <Button
            variant="ghost"
            onClick={handleLogout}
            style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.22)' }}
          >
            Đăng xuất
          </Button>
        </div>
      </div>

      <div className="account-grid">
        <Link to="/my-bookings" className="card" style={{ color: 'inherit' }}>
          <span className="quick-icon quick-icon-amber" style={{ marginBottom: 12 }}>
            <IconOrderTicket width={24} height={24} />
          </span>
          <h3>Đơn của tôi</h3>
          <p className="muted small" style={{ margin: 0 }}>
            Xem các khung giờ sắp tới, lấy mã QR Check-in 6 chữ số hoặc hủy sân hoàn tiền trực tuyến.
          </p>
        </Link>

        <Link to="/pro" className="card" style={{ color: 'inherit' }}>
          <span className="quick-icon quick-icon-blue" style={{ marginBottom: 12 }}>
            <IconMemberCard width={24} height={24} />
          </span>
          <h3>Thẻ hội viên &amp; Lịch sử gói</h3>
          <p className="muted small" style={{ margin: 0 }}>
            Kiểm tra thời hạn đặc quyền giảm 20% và lịch sử giao dịch nâng cấp gói Pro.
          </p>
        </Link>

        <Link to="/courts" className="card" style={{ color: 'inherit' }}>
          <span className="quick-icon quick-icon-green" style={{ marginBottom: 12 }}>
            <IconCourtGrid width={24} height={24} />
          </span>
          <h3>Đặt sân mới</h3>
          <p className="muted small" style={{ margin: 0 }}>
            Tra cứu lịch trống 6 sân theo ngày với mức giá ưu đãi áp dụng theo hạng thẻ của bạn.
          </p>
        </Link>

        <Link to="/support" className="card" style={{ color: 'inherit' }}>
          <span className="quick-icon quick-icon-purple" style={{ marginBottom: 12 }}>
            <IconHeadset width={24} height={24} />
          </span>
          <h3>CSKH trực tuyến</h3>
          <p className="muted small" style={{ margin: 0 }}>
            Liên hệ đội ngũ vận hành cụm sân hoặc tra cứu quy định Check-in &amp; hoàn tiền.
          </p>
        </Link>
      </div>
    </div>
  );
}
