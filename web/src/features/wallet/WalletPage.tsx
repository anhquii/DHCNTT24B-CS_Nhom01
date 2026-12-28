import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, CreditCard, ShieldCheck, Wallet } from '@phosphor-icons/react';
import { useAuth } from '../../auth/AuthContext';
import { ApiError } from '../../lib/client';
import { formatDateTime, formatMoney } from '../../lib/format';
import { Alert, EmptyState, Loading } from '../../shared/Feedback';
import { Button, MoneyText, StatusBadge, Table, type Column } from '../../shared/ui';
import { walletApi, type WalletSummaryDto, type WalletTransactionDto } from './walletApi';

function formatCardNumber(userId: string): string {
  const hex = userId.replace(/-/g, '').toUpperCase().slice(0, 12);
  const digits = Array.from(hex, (ch) => (ch.charCodeAt(0) % 10).toString()).join('');
  return `SHUB  ${digits.slice(0, 4)}  ${digits.slice(4, 8)}  ${digits.slice(8, 12)}`;
}

function getTxLabel(type: string): { text: string; isCredit: boolean } {
  switch (type) {
    case 'REFUND_CREDIT':
      return { text: 'Hoàn tiền hủy sân', isCredit: true };
    case 'PRO_PAYMENT':
      return { text: 'Thanh toán Gói Pro', isCredit: false };
    case 'BOOKING_PAYMENT':
      return { text: 'Thanh toán đặt sân', isCredit: false };
    default:
      return { text: type, isCredit: true };
  }
}

export function WalletPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<WalletSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSummary(await walletApi.getMyWallet());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được thông tin Thẻ số dư SportHub.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<WalletTransactionDto>[] = [
    {
      key: 'time',
      header: 'Thời gian',
      render: (t) => formatDateTime(t.createdAt),
    },
    {
      key: 'type',
      header: 'Loại giao dịch',
      render: (t) => {
        const info = getTxLabel(t.type);
        return (
          <span
            className="badge"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: info.isCredit ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.12)',
              color: info.isCredit ? '#047857' : '#b91c1c',
            }}
          >
            {info.isCredit ? <ArrowDownLeft size={14} weight="bold" /> : <ArrowUpRight size={14} weight="bold" />}
            {info.text}
          </span>
        );
      },
    },
    {
      key: 'note',
      header: 'Nội dung',
      render: (t) => t.note,
    },
    {
      key: 'amount',
      header: 'Biến động',
      align: 'right',
      render: (t) => {
        const { isCredit } = getTxLabel(t.type);
        return (
          <strong style={{ color: isCredit ? '#059669' : '#dc2626' }}>
            {isCredit ? '+' : '-'}
            {formatMoney(t.amount)}
          </strong>
        );
      },
    },
    {
      key: 'balanceAfter',
      header: 'Số dư sau GD',
      align: 'right',
      render: (t) => <MoneyText value={t.balanceAfter} />,
    },
  ];

  if (loading) return <Loading text="Đang tải thông tin Thẻ số dư SportHub..." />;

  const balance = summary?.balance ?? 0;
  const transactions = summary?.transactions ?? [];

  return (
    <div className="stack">
      <div className="page-banner">
        <div>
          <span className="badge badge-info" style={{ marginBottom: 8 }}>
            Thẻ số dư nội bộ · SportHub Wallet
          </span>
          <h1>Thẻ số dư SportHub</h1>
          <p className="muted" style={{ margin: 0 }}>
            Tiền hoàn khi hủy đặt sân hợp lệ được tự động lưu giữ an toàn tại đây để bạn dùng mua Gói Pro hoặc đặt sân lần tiếp theo.
          </p>
        </div>
        <div className="row-gap">
          <Link to="/account" className="btn btn-secondary">
            Quay lại Tài khoản
          </Link>
          <Button variant="ghost" onClick={() => void load()}>
            Làm mới
          </Button>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {/* Thẻ số dư điện tử SportHub */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1.25rem',
          alignItems: 'stretch',
        }}
      >
        <section
          aria-label="Thẻ số dư SportHub"
          style={{
            borderRadius: 20,
            padding: '1.75rem',
            background: 'linear-gradient(135deg, #06281e 0%, #0d4b37 55%, #059669 100%)',
            color: '#fff',
            boxShadow: '0 18px 40px rgba(6, 40, 30, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 220,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CreditCard size={26} weight="duotone" />
              <div>
                <div style={{ fontSize: '0.74rem', letterSpacing: '0.12em', opacity: 0.78 }}>SPORTHUB WALLET CARD</div>
                <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>Thẻ số dư hoàn tiền</div>
              </div>
            </div>
            {user && <StatusBadge status={user.tier} />}
          </div>

          <div style={{ margin: '1.25rem 0' }}>
            <div style={{ fontSize: '0.82rem', opacity: 0.8, marginBottom: 4 }}>Số dư khả dụng</div>
            <div style={{ fontSize: '2.1rem', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
              {formatMoney(balance)}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '0.72rem', opacity: 0.72, letterSpacing: '0.08em' }}>CHỦ THẺ</div>
              <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>{user?.fullName ?? 'Hội viên SportHub'}</div>
            </div>
            <div style={{ fontFamily: 'monospace', fontSize: '0.88rem', opacity: 0.86, letterSpacing: '0.08em' }}>
              {user ? formatCardNumber(user.id) : 'SHUB  0000  0000  0000'}
            </div>
          </div>
        </section>

        <section className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
          <div className="stack" style={{ gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="quick-icon quick-icon-green">
                <Wallet size={22} />
              </span>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Cách sử dụng Thẻ số dư</h2>
                <p className="muted small" style={{ margin: 0 }}>Tự động cộng khi hủy sân · Không mất phí</p>
              </div>
            </div>
            <ul className="muted small" style={{ margin: 0, paddingLeft: '1.15rem', display: 'grid', gap: 6 }}>
              <li>Khi bạn hủy đơn đặt sân đủ điều kiện hoàn tiền (UC-08), tiền hoàn sẽ được <strong>cộng trực tiếp</strong> vào Thẻ này ngay lập tức.</li>
              <li>Số dư Thẻ có thể dùng để <strong>mua hoặc gia hạn Gói hội viên Pro</strong> ngay mà không cần quét mã QR.</li>
              <li>Mọi giao dịch cộng/trừ đều được ghi nhận minh bạch trong lịch sử sổ cái bên dưới.</li>
            </ul>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#047857', fontSize: '0.84rem', fontWeight: 500 }}>
              <ShieldCheck size={18} weight="fill" />
              <span>Số dư được bảo toàn vô thời hạn trong tài khoản SportHub của bạn.</span>
            </div>
          </div>

          <div className="row-gap" style={{ flexWrap: 'wrap' }}>
            <Link to="/pro" className="btn btn-primary">
              Dùng số dư mua Gói Pro
            </Link>
            <Link to="/my-bookings" className="btn btn-secondary">
              Xem đơn đặt sân của tôi
            </Link>
          </div>
        </section>
      </div>

      {/* Lịch sử biến động số dư */}
      <div className="card">
        <h2>Lịch sử biến động Thẻ số dư</h2>
        {transactions.length === 0 ? (
          <EmptyState
            title="Chưa có giao dịch nào"
            description="Khi bạn hủy sân được hoàn tiền hoặc dùng số dư thanh toán Gói Pro, lịch sử biến động sẽ hiển thị tại đây."
          />
        ) : (
          <Table columns={columns} rows={transactions} rowKey={(t) => t.id} />
        )}
      </div>
    </div>
  );
}
