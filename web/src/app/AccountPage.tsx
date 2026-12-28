import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet } from '@phosphor-icons/react';
import { useAuth } from '../auth/AuthContext';
import { walletApi } from '../features/wallet/walletApi';
import {
  IconCourtGrid,
  IconMemberCard,
  IconOrderTicket,
  IconTrophy,
} from '../shared/Icons';
import { Button, StatusBadge } from '../shared/ui';
import { formatDateTime, formatMoney } from '../lib/format';

export function AccountPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  useEffect(() => {
    if (user?.role !== 'CUSTOMER') return;
    let active = true;
    walletApi
      .getMyWallet()
      .then((res) => {
        if (active) setWalletBalance(res.balance);
      })
      .catch(() => {
        if (active) setWalletBalance(null);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleLogout = () => {
    signOut();
    navigate('/');
  };

  if (!user) {
    return (
      <div className="stack">
        <div className="account-hero">
          <div>
            <span className="hero-eyebrow" style={{ marginBottom: 6 }}>SPORTHUB • HỘI VIÊN</span>
            <h1 style={{ color: '#fff', marginBottom: 6 }}>Tài khoản hội viên</h1>
            <p style={{ color: 'rgba(255,255,255,0.78)', margin: 0 }}>
              Đăng nhập hoặc tạo tài khoản mới để quản lý đơn đặt sân, nhận mã QR Check-in và mở đặc quyền Thẻ hội viên Pro.
            </p>
          </div>
          <div className="row-gap">
            <Link to="/login" className="btn btn-primary">
              Đăng nhập ngay
            </Link>
            <Link
              to="/register"
              className="btn btn-ghost"
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
            >
              Đăng ký tài khoản
            </Link>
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

          <Link to="/wallet" className="card" style={{ color: 'inherit' }}>
            <span className="quick-icon quick-icon-purple" style={{ marginBottom: 12 }}>
              <Wallet size={24} />
            </span>
            <h3>Thẻ số dư SportHub</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Lưu giữ tiền hoàn khi hủy đặt sân để dùng thanh toán Gói Pro hoặc đặt sân lần tiếp theo.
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
              <StatusBadge status={user.role === 'OWNER' ? 'OWNER' : user.tier} />
            </div>
            <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.92rem' }}>
              {user.phone} · {user.email}
            </div>
            {user.role === 'CUSTOMER' && user.tier === 'PRO' && user.proExpiresAtUtc && (
              <div style={{ color: '#34d399', fontSize: '0.84rem', marginTop: 4 }}>
                Hiệu lực hội viên Pro đến {formatDateTime(user.proExpiresAtUtc)}
              </div>
            )}
            {user.role === 'OWNER' && (
              <div style={{ color: '#34d399', fontSize: '0.84rem', marginTop: 4 }}>
                Quyền Quản trị Chủ sân (OWNER) – Quản lý cấu hình 6 sân, bảng giá và doanh thu
              </div>
            )}
          </div>
        </div>

        <div className="row-gap">
          {user.role === 'OWNER' ? (
            <Link to="/owner/courts" className="btn btn-primary">
              Cấu hình sân &amp; Bảng giá
            </Link>
          ) : (
            <Link to="/pro" className="btn btn-primary">
              {user.tier === 'PRO' ? 'Gia hạn Thẻ Pro' : 'Nâng cấp Thẻ Pro'}
            </Link>
          )}
          <Button
            variant="ghost"
            onClick={handleLogout}
            style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.22)' }}
          >
            Đăng xuất
          </Button>
        </div>
      </div>

      {user.role === 'OWNER' ? (
        <div className="account-grid">
          <Link to="/owner/courts" className="card" style={{ color: 'inherit' }}>
            <span className="quick-icon quick-icon-green" style={{ marginBottom: 12 }}>
              <IconCourtGrid width={24} height={24} />
            </span>
            <h3>UC-14: Cấu hình 6 Sân &amp; Bảng giá</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Chỉnh sửa thông tin sân, trạng thái hoạt động/bảo trì và đơn giá Giờ thường / Giờ cao điểm.
            </p>
          </Link>

          <Link to="/owner/revenue" className="card" style={{ color: 'inherit' }}>
            <span className="quick-icon quick-icon-amber" style={{ marginBottom: 12 }}>
              <IconTrophy width={24} height={24} />
            </span>
            <h3>UC-15: Thống kê doanh thu</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Theo dõi doanh thu đặt sân, gói thành viên Pro, tiền hoàn hủy đơn và tỷ lệ lấp đầy từng sân.
            </p>
          </Link>

          <Link to="/courts" className="card" style={{ color: 'inherit' }}>
            <span className="quick-icon quick-icon-blue" style={{ marginBottom: 12 }}>
              <IconOrderTicket width={24} height={24} />
            </span>
            <h3>Xem lịch sân trực tiếp</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Kiểm tra bảng giá và lưới khung giờ hiển thị thực tế phía khách hàng sau khi cấu hình.
            </p>
          </Link>
        </div>
      ) : (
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

          <Link to="/wallet" className="card" style={{ color: 'inherit' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
              <span className="quick-icon quick-icon-purple">
                <Wallet size={24} />
              </span>
              {walletBalance !== null && (
                <span
                  className="badge"
                  style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#047857', fontWeight: 700 }}
                >
                  {formatMoney(walletBalance)}
                </span>
              )}
            </div>
            <h3>Thẻ số dư SportHub</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Xem số dư tiền hoàn khi hủy đặt sân, lịch sử biến động và dùng thanh toán Gói Pro trực tiếp.
            </p>
          </Link>
        </div>
      )}
    </div>
  );
}
