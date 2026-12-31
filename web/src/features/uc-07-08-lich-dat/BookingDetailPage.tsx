import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../../lib/client';
import { bookingApi } from './bookingApi';
import type { BookingItemDto, BookingOrderDetailDto, RefundPreviewDto } from '../../lib/types';
import { Alert, Loading, Modal } from '../../shared/Feedback';
import { useToast } from '../../shared/toastContext';
import { CheckInPassCard } from './OrderCard';
import { Button, Field, MoneyText, StatusBadge, Table, type Column } from '../../shared/ui';
import { formatDate, formatDateTime, formatMoney, hourRange } from '../../lib/format';

type CancelTarget =
  | { kind: 'order' }
  | { kind: 'item'; item: BookingItemDto };

export function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();

  const [order, setOrder] = useState<BookingOrderDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Trạng thái hộp thoại hủy (UC-08)
  const [target, setTarget] = useState<CancelTarget | null>(null);
  const [preview, setPreview] = useState<RefundPreviewDto | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      try {
        const detail = await bookingApi.detail(id);
        if (!active) return;
        setOrder(detail);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Không tải được chi tiết đơn.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const openCancel = async (next: CancelTarget) => {
    if (!order) return;
    setTarget(next);
    setPreview(null);
    setReason('');
    setPreviewLoading(true);
    try {
      const p = await bookingApi.preview(order.id, next.kind === 'item' ? next.item.id : undefined);
      setPreview(p);
    } catch (err) {
      setPreview({
        allowed: false,
        paidAmount: 0,
        refundAmount: 0,
        retainedAmount: 0,
        refundPercent: 0,
        message: err instanceof ApiError ? err.message : 'Không kiểm tra được điều kiện hủy.',
        errorCode: err instanceof ApiError ? err.code : null,
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const confirmCancel = async () => {
    if (!order || !target) return;
    setCancelling(true);
    try {
      const res = target.kind === 'item'
        ? await bookingApi.cancelItem(order.id, target.item.id, reason || undefined)
        : await bookingApi.cancelOrder(order.id, reason || undefined);
      setOrder(res.order);
      setTarget(null);
      toast.show(
        res.refund.refundAmount > 0
          ? `Đã hủy thành công. Số tiền hoàn: ${formatMoney(res.refund.refundAmount)}.`
          : 'Đã hủy thành công.',
        'success'
      );
    } catch (err) {
      toast.show(err instanceof ApiError ? `${err.message} (${err.code})` : 'Hủy thất bại.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <Loading text="Đang tải chi tiết đơn..." />;
  if (error || !order) {
    return (
      <div className="stack">
        <Alert tone="error">{error ?? 'Không tìm thấy đơn đặt sân.'}</Alert>
        <Link to="/my-bookings" className="btn btn-secondary">← Quay lại danh sách đơn</Link>
      </div>
    );
  }

  const activeItems = order.items.filter((i) => i.status === 'CONFIRMED');
  const canCancelAny = activeItems.some((i) => i.canCancel);
  const isCancelledStatus = (st: BookingItemDto['status']) =>
    st === 'CANCELLED_BY_USER' || st === 'CANCELLED_BY_OWNER' || st === 'NO_SHOW_CANCELLED';

  const columns: Column<BookingItemDto>[] = [
    { key: 'court', header: 'Sân', render: (i) => <strong>{i.courtName}</strong> },
    { key: 'date', header: 'Ngày', render: (i) => formatDate(i.date) },
    { key: 'hour', header: 'Khung giờ', render: (i) => hourRange(i.startHour, i.endHour) },
    { key: 'price', header: 'Giá', align: 'right', render: (i) => <MoneyText value={i.price} /> },
    { key: 'status', header: 'Trạng thái', render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'action',
      header: 'Thao tác',
      align: 'right',
      render: (i) =>
        isCancelledStatus(i.status) ? (
          <span className="muted small">Hoàn <MoneyText value={i.refundAmount} /></span>
        ) : i.canCancel ? (
          <Button variant="danger" onClick={() => openCancel({ kind: 'item', item: i })}>Hủy sân này</Button>
        ) : (
          <span className="muted small">Không thể hủy</span>
        ),
    },
  ];

  return (
    <div className="stack booking-detail-stack">
      <div className="page-head">
        <div>
          <Link to="/my-bookings" className="muted small">← Lịch đặt của tôi</Link>
          <div className="row-gap">
            <h1>Đơn #{order.code}</h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="muted small">Đặt lúc {formatDateTime(order.createdAtUtc)}</p>
        </div>

        {canCancelAny && (
          <Button variant="danger" onClick={() => openCancel({ kind: 'order' })}>
            Hủy toàn bộ đơn
          </Button>
        )}
      </div>

      {/* Mã Check-in 6 chữ số + QR */}
      <CheckInPassCard order={order} />

      {/* Tổng quan thanh toán */}
      <div className="card summary-grid">
        <div>
          <span className="muted small">Tổng tiền đơn</span>
          <div className="money-lg"><MoneyText value={order.totalAmount} /></div>
        </div>
        <div>
          <span className="muted small">Đã thanh toán</span>
          <div className="money-lg"><MoneyText value={order.paidAmount} /></div>
        </div>
        <div>
          <span className="muted small">Đã hoàn tiền</span>
          <div className="money-lg"><MoneyText value={order.refundedAmount} /></div>
        </div>
      </div>

      {/* Danh sách sân/khung giờ trong đơn */}
      <div className="card booking-details-card">
        <h2>Chi tiết các sân đã đặt ({order.items.length})</h2>
        <Table columns={columns} rows={order.items} rowKey={(i) => i.id} />
        <p className="muted small" style={{ marginTop: 12 }}>
          Chính sách hủy: Hủy trước ≥ 08 giờ hoàn 100% số đã trả · Dưới 08 giờ không hoàn tiền (0đ) · Không thể hủy trong cửa sổ Check-in (15 phút trước giờ bắt đầu).
        </p>
      </div>

      {/* Hộp thoại xác nhận hủy (UC-08) */}
      <Modal
        open={!!target}
        title={target?.kind === 'item' ? 'Xác nhận hủy một sân' : 'Xác nhận hủy toàn bộ đơn'}
        onClose={() => setTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setTarget(null)}>Đóng</Button>
            {preview?.allowed && (
              <Button variant="danger" loading={cancelling} onClick={confirmCancel}>
                Xác nhận hủy
              </Button>
            )}
          </>
        }
      >
        {target?.kind === 'item' ? (
          <p>
            Bạn đang hủy <strong>{target.item.courtName}</strong> ngày <strong>{formatDate(target.item.date)}</strong> ({hourRange(target.item.startHour, target.item.endHour)}).
            Các sân còn lại trong đơn sẽ được giữ nguyên.
          </p>
        ) : (
          <p>Bạn đang hủy <strong>toàn bộ {activeItems.length} khung giờ</strong> còn hiệu lực của đơn #{order.code}.</p>
        )}

        {previewLoading ? (
          <Loading text="Đang tính số tiền hoàn dự kiến..." />
        ) : preview ? (
          preview.allowed ? (
            <div className="stack">
              <Alert tone="warning" title="Dự kiến hoàn tiền">
                <div>{preview.message}</div>
                <div className="kv-row"><span>Đã thanh toán:</span><MoneyText value={preview.paidAmount} /></div>
                <div className="kv-row"><span>Giữ lại (cọc):</span><MoneyText value={preview.retainedAmount} /></div>
                <div className="kv-row"><span><strong>Hoàn lại cho bạn:</strong></span><strong><MoneyText value={preview.refundAmount} /></strong></div>
              </Alert>
              <Field
                label="Lý do hủy (không bắt buộc)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ví dụ: Bận đột xuất"
              />
            </div>
          ) : (
            <Alert tone="error" title="Không thể hủy">
              {preview.message} {preview.errorCode && `(${preview.errorCode})`}
            </Alert>
          )
        ) : null}
      </Modal>
    </div>
  );
}
