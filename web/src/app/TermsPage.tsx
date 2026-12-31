import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  Crown,
  Headset,
  QrCode,
} from '@phosphor-icons/react';

const SUMMARY_PILLS = [
  { label: 'Giờ mở cửa', value: '08:00 – 22:00' },
  { label: 'Đặt trước', value: 'Tối đa 7 ngày' },
  { label: 'Thanh toán', value: 'Cọc 20% / 100%' },
  { label: 'Hoàn 100%', value: 'Hủy ≥ 8 giờ' },
  { label: 'Check-in', value: '± 15 phút' },
];

export function TermsPage() {
  return (
    <div className="ed-terms-page">
      <header className="ed-terms-hero" data-reveal="up">
        <span className="ed-eyebrow-pill">ĐIỀU KHOẢN &amp; HỖ TRỢ · SPORTHUB</span>
        <h1 className="ed-terms-title">
          Quy định <span className="ed-serif-italic">đặt sân &amp; hỗ trợ</span>
        </h1>
        <p className="ed-terms-lead">
          Tóm tắt những thông tin quan trọng nhất khi đặt sân, thanh toán, hủy hoàn tiền và kênh liên hệ hỗ trợ tại SportHub.
        </p>

        <div className="ed-terms-summary" aria-label="Thông số chính">
          {SUMMARY_PILLS.map((item) => (
            <div key={item.label} className="ed-terms-summary-chip">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </header>

      <div className="ed-terms-grid">
        {/* 1. Đặt sân & giữ chỗ */}
        <section className="ed-terms-card" aria-labelledby="term-booking" data-reveal="up" data-reveal-delay="60">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <CalendarCheck size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">01</span>
              <h2 id="term-booking">Đặt sân &amp; giữ chỗ</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              Mở cửa <strong>08:00 – 22:00</strong> hằng ngày (giờ cao điểm <strong>17:00 – 21:00</strong>), hỗ trợ đặt trước tối đa <strong>7 ngày</strong>.
            </li>
            <li>
              Có thể đặt tối đa <strong>6 sân</strong> trong 1 đơn; các khung giờ trên cùng một sân phải <strong>liền kề nhau</strong>.
            </li>
            <li>
              Sân chỉ được giữ chính thức sau khi bạn <strong>xác nhận thanh toán</strong> thành công.
            </li>
          </ul>
        </section>

        {/* 2. Bảng giá & Gói Pro */}
        <section className="ed-terms-card" aria-labelledby="term-membership" data-reveal="up" data-reveal-delay="120">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <Crown size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">02</span>
              <h2 id="term-membership">Giá sân &amp; Thẻ hội viên Pro</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              <strong>Gói Thường:</strong> 80.000đ/giờ thường · 120.000đ/giờ cao điểm (không đặt cách trống 1 giờ trên cùng sân trong ngày).
            </li>
            <li>
              <strong>Gói Pro (199.000đ / 30 ngày):</strong> giảm còn 50.000đ/giờ thường · 80.000đ/giờ cao điểm, đặt linh hoạt mọi khung giờ.
            </li>
            <li>
              Gia hạn Gói Pro khi còn hạn sẽ được <strong>cộng dồn thêm 30 ngày</strong>.
            </li>
          </ul>
        </section>

        {/* 3. Thanh toán & Check-in */}
        <section className="ed-terms-card" aria-labelledby="term-checkin" data-reveal="up" data-reveal-delay="60">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <QrCode size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">03</span>
              <h2 id="term-checkin">Thanh toán QR &amp; Check-in</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              Chọn <strong>cọc 20%</strong> (80% còn lại thanh toán tại quầy) hoặc <strong>trả đủ 100%</strong> qua mã QR.
            </li>
            <li>
              Nhận <strong>mã 6 số &amp; mã QR Check-in</strong> trong mục <Link to="/my-bookings">Lịch đặt của tôi</Link>.
            </li>
            <li>
              Check-in trong vòng <strong>± 15 phút</strong> quanh giờ bắt đầu; quá 15 phút hệ thống tự hủy và không hoàn tiền.
            </li>
          </ul>
        </section>

        {/* 4. Hủy sân & hoàn tiền */}
        <section className="ed-terms-card" aria-labelledby="term-refund" data-reveal="up" data-reveal-delay="120">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <Clock size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">04</span>
              <h2 id="term-refund">Hủy sân &amp; hoàn tiền</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              <strong>Hủy trước ≥ 8 giờ:</strong> <span className="ed-terms-badge is-good">Hoàn 100%</span> số tiền đã thanh toán.
            </li>
            <li>
              <strong>Hủy dưới 8 giờ hoặc không đến:</strong> <span className="ed-terms-badge is-muted">Không hoàn tiền</span>.
            </li>
            <li>
              <strong>Hủy sát giờ (trong 15 phút trước giờ chơi):</strong> không hủy trực tuyến, vui lòng liên hệ trực tiếp quầy.
            </li>
            <li>
              <strong>Chủ sân hủy do sự cố:</strong> <span className="ed-terms-badge is-good">Hoàn 100%</span> số tiền đã trả.
            </li>
          </ul>
        </section>

        {/* 5. Liên hệ hỗ trợ */}
        <section className="ed-terms-card ed-terms-card-wide" aria-labelledby="term-support" data-reveal="up" data-reveal-delay="60">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <Headset size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">Hỗ trợ khách hàng</span>
              <h2 id="term-support">Liên hệ &amp; giải đáp nhanh</h2>
            </div>
          </div>
          <ul className="ed-terms-list ed-terms-list-2col">
            <li>
              <strong>Hotline / Zalo hỗ trợ:</strong> <a href="tel:0900000000">0900 000 000</a>
            </li>
            <li>
              <strong>Email CSKH:</strong> <a href="mailto:cskh@sporthub.vn">cskh@sporthub.vn</a>
            </li>
            <li>
              <strong>Địa chỉ sân:</strong> 783 Phạm Hữu Lầu, P6, Cao Lãnh, Đồng Tháp
            </li>
            <li>
              <strong>Thời gian hỗ trợ:</strong> 08:00 – 22:00 tất cả các ngày trong tuần
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
