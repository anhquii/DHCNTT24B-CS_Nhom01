import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../lib/client';
import { bookingApi, type BookingFilter } from './bookingApi';
import type { BookingOrderSummaryDto } from '../../lib/types';
import { Alert, EmptyState, Loading } from '../../shared/Feedback';
import { Pagination } from '../../shared/Pagination';
import { OrderCard } from './OrderCard';

const PAGE_SIZE = 10;

const TABS: { key: BookingFilter; label: string }[] = [
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'all', label: 'Tất cả' },
  { key: 'history', label: 'Lịch sử' },
];

function parsePage(raw: string | null): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

export function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePage(searchParams.get('page'));
  const [filter, setFilter] = useState<BookingFilter>('upcoming');
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [orders, setOrders] = useState<BookingOrderSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setPageInUrl = useCallback(
    (nextPage: number) => {
      const next = new URLSearchParams(searchParams);
      if (nextPage <= 1) next.delete('page');
      else next.set('page', String(nextPage));
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await bookingApi.list(filter, page, PAGE_SIZE);
        if (!active) return;
        setOrders(res.items);
        setTotalPages(res.totalPages);
        setTotalCount(res.totalCount);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Không tải được danh sách đơn đặt sân.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [filter, page]);

  const handleTabChange = (next: BookingFilter) => {
    setLoading(true);
    setError(null);
    setFilter(next);
    if (page !== 1) setPageInUrl(1);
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

          <Pagination
            page={page}
            totalPages={totalPages}
            totalCount={totalCount}
            itemLabel="đơn"
            onPageChange={setPageInUrl}
          />
        </>
      )}
    </div>
  );
}
