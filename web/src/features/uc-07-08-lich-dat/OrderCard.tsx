import { Link } from 'react-router-dom';
import { QrCode as QrCodeIcon } from '@phosphor-icons/react';
import type { BookingOrderDetailDto, BookingOrderSummaryDto } from '../../lib/types';
import { formatDate, formatDateTime } from '../../lib/format';
import { QrCode } from '../../shared/QrCode';
import { MoneyText, StatusBadge } from '../../shared/ui';

interface OrderSummaryCardProps {
  order: BookingOrderSummaryDto;
}

function getPaymentBadge(order: BookingOrderSummaryDto): { text: string; tone: string } {
  if (order.refundedAmount > 0) return { text: 'Đã hoàn tiền', tone: 'info' };
  if (order.paidAmount >= order.totalAmount && order.totalAmount > 0) return { text: 'Đã trả đủ', tone: 'success' };
  if (order.paidAmount > 0) return { text: 'Đã cọc', tone: 'warning' };
  return { text: 'Chưa thanh toán', tone: 'muted' };
}

/** Thẻ thông tin đơn đặt sân trong danh sách "Lịch đặt của tôi" (UC-07, tối ưu 375px). */
export function OrderCard({ order }: OrderSummaryCardProps) {
  const payBadge = getPaymentBadge(order);

  return (
    <article className="card order-card">
      <div className="order-card-top">
        <div>
          <span className="order-code">#{order.code}</span>
          <div className="muted small">Đặt lúc {formatDateTime(order.createdAtUtc)}</div>
        </div>
        <div className="row-gap">
          <span className={`badge badge-${payBadge.tone}`}>{payBadge.text}</span>
          <StatusBadge status={order.status} />
        </div>
      </div>

      <div className="order-card-meta">
        <div>
          <span className="muted small">Ngày chơi</span>
          <div><strong>{order.firstDate ? formatDate(order.firstDate) : '–'}</strong></div>
        </div>
        <div>
          <span className="muted small">Số sân / khung giờ</span>
          <div><strong>{order.courtCount} sân · {order.slotCount} giờ</strong></div>
        </div>
        <div>
          <span className="muted small">Tổng tiền</span>
          <div><MoneyText value={order.totalAmount} /></div>
        </div>
      </div>

      <div className="order-card-actions">
        <Link to={`/my-bookings/${order.id}`} className="btn btn-secondary">
          <QrCodeIcon size={18} aria-hidden="true" />
          <span>Xem chi tiết, QR Check-in &amp; Hủy</span>
        </Link>
      </div>
    </article>
  );
}

/** Khối hiển thị mã nhận sân 6 chữ số & QR Check-in trong chi tiết đơn (UC-07). */
export function CheckInPassCard({ order }: { order: BookingOrderDetailDto }) {
  if (!order.checkInCode || !order.checkInQrContent) return null;
  return (
    <div className="card checkin-card">
      <div className="checkin-qr">
        <QrCode value={order.checkInQrContent} size={148} label={`Mã QR Check-in đơn ${order.code}`} />
      </div>
      <div className="checkin-info">
        <span className="muted small">Mã nhận sân (Check-in)</span>
        <div className="checkin-code" data-testid="checkin-code">{order.checkInCode}</div>
        <p className="muted small">Xuất trình mã QR hoặc đọc 6 chữ số này tại quầy trong cửa sổ nhận sân (±15 phút quanh giờ bắt đầu).</p>
      </div>
    </div>
  );
}
