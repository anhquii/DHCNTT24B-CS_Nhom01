import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../lib/client';
import { bookingApi, type BookingFilter } from './bookingApi';
import type { BookingOrderSummaryDto } from '../../lib/types';
import { Alert, EmptyState, Loading } from '../../shared/Feedback';
import { Button } from '../../shared/ui';
import { OrderCard } from './OrderCard';

const PAGE_SIZE = 10;

const TABS: { key: BookingFilter; label: string }[] = [
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'all', label: 'Tất cả' },
  { key: 'history', label: 'Lịch sử' },
];

export function MyBookingsPage() {
  const [filter, setFilter] = useState<BookingFilter>('upcoming');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [orders, setOrders] = useState<BookingOrderSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await bookingApi.list(filter, page, PAGE_SIZE);
      setOrders(res.items);
      setTotalPages(res.totalPages);
      setTotalCount(res.totalCount);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được danh sách đơn đặt sân.');
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => { load(); }, [load]);

  const handleTabChange = (next: BookingFilter) => {
    setFilter(next);
    setPage(1);
  };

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
              onClick={() => handleTabChange(t.key)}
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
        <>
          <div className="order-grid">
            {orders.map((o) => <OrderCard key={o.id} order={o} />)}
          </div>

          {totalPages > 1 && (
            <nav className="row-between" aria-label="Phân trang danh sách đơn">
              <span className="muted small">
                Trang {page} / {totalPages} · Tổng {totalCount} đơn
              </span>
              <div className="row-gap">
                <Button
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ← Trang trước
                </Button>
                <Button
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Trang sau →
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
