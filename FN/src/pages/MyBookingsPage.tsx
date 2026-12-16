import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { bookingApi, type BookingFilter } from '../api/services';
import type { BookingOrderSummaryDto } from '../api/types';
import { Alert, EmptyState, Loading } from '../components/Feedback';
import { OrderCard } from '../components/OrderCard';

const TABS: { key: BookingFilter; label: string }[] = [
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'all', label: 'Tất cả' },
  { key: 'history', label: 'Lịch sử' },
];

export function MyBookingsPage() {
  const [filter, setFilter] = useState<BookingFilter>('upcoming');
  const [orders, setOrders] = useState<BookingOrderSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await bookingApi.list(filter));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được danh sách đơn đặt sân.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="stack">
      <div className="page-banner">
        <div>
          <span className="badge badge-warning" style={{ marginBottom: 8 }}>Quản lý lịch ra sân</span>
          <h1>Đơn của tôi</h1>
          <p className="muted" style={{ margin: 0 }}>
            Xem chi tiết đơn, nhận mã QR Check-in 6 chữ số tại sân và hủy lịch trực tuyến khi cần.
          </p>
        </div>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={filter === t.key}
              className={`tab ${filter === t.key ? 'tab-active' : ''}`}
              onClick={() => setFilter(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {loading ? (
        <Loading text="Đang tải đơn đặt sân..." />
      ) : orders.length === 0 ? (
        <EmptyState
          title="Chưa có đơn đặt sân nào"
          description="Hãy xem lịch 6 sân trống để chọn khung giờ phù hợp cho buổi cầu tiếp theo."
          action={<Link to="/courts" className="btn btn-primary">Tìm &amp; xem lịch sân</Link>}
        />
      ) : (
        <div className="order-grid">
          {orders.map((o) => <OrderCard key={o.id} order={o} />)}
        </div>
      )}
    </div>
  );
}
