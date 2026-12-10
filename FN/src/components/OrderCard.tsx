import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import type { BookingOrderDetailDto, BookingOrderSummaryDto } from '../api/types';
import { formatDate, formatDateTime } from '../utils/format';
import { MoneyText, StatusBadge } from './ui';

interface OrderSummaryCardProps {
  order: BookingOrderSummaryDto;
}

/** Thẻ thông tin đơn đặt sân trong danh sách "Lịch đặt của tôi" (UC-07). */
export function OrderCard({ order }: OrderSummaryCardProps) {
  return (
    <article className="card order-card">
      <div className="order-card-top">
        <div>
          <span className="order-code">#{order.code}</span>
          <div className="muted small">Đặt lúc {formatDateTime(order.createdAtUtc)}</div>
        </div>
        <StatusBadge status={order.status} />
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
        <Link to={`/my-bookings/${order.id}`} className="btn btn-secondary">Xem chi tiết &amp; QR Check-in</Link>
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
        <QRCodeSVG value={order.checkInQrContent} size={148} includeMargin />
      </div>
      <div className="checkin-info">
        <span className="muted small">Mã nhận sân (Check-in)</span>
        <div className="checkin-code" data-testid="checkin-code">{order.checkInCode}</div>
        <p className="muted small">Xuất trình mã QR hoặc đọc 6 chữ số này tại quầy trong vòng 30 phút trước giờ chơi.</p>
      </div>
    </div>
  );
}
