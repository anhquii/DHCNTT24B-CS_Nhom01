import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  Crown,
  QrCode,
  Receipt,
  ShieldCheck,
} from '@phosphor-icons/react';

const SUMMARY_PILLS = [
  { label: 'Giờ mở cửa', value: '08:00 – 22:00' },
  { label: 'Giờ cao điểm', value: '17:00 – 21:00' },
  { label: 'Mức cọc', value: '20% hoặc 100%' },
  { label: 'Hoàn 100%', value: 'Hủy ≥ 08 giờ' },
  { label: 'Check-in', value: '± 15 phút' },
];

export function TermsPage() {
  return (
    <div className="ed-terms-page">
      {/* Đầu trang gọn gàng */}
      <header className="ed-terms-hero" data-reveal="up">
        <span className="ed-eyebrow-pill">ĐIỀU KHOẢN &amp; QUY ĐỊNH · SPORTHUB</span>
        <h1 className="ed-terms-title">
          Điều khoản <span className="ed-serif-italic">sử dụng &amp; đặt sân</span>
        </h1>
        <p className="ed-terms-lead">
          Tổng hợp đầy đủ quy định về đặt sân, bảng giá Gói Thường / Gói Pro, thanh toán QR, Check-in nhận sân, hủy hoàn tiền và bảo mật tài khoản tại hệ thống 06 sân cầu lông SportHub.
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

      {/* 6 mục điều khoản bám sát BR-001 đến BR-014 & SRS v1.7 */}
      <div className="ed-terms-grid">
        {/* 1. Đặt sân & Lưới giờ 04 màu */}
        <section className="ed-terms-card" aria-labelledby="term-booking" data-reveal="up" data-reveal-delay="60">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <CalendarCheck size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">Điều 1 · BR-001, BR-002, BR-007</span>
              <h2 id="term-booking">Quy định đặt sân &amp; giữ chỗ</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              Cơ sở vận hành <strong>06 sân cầu lông</strong> từ <strong>08:00 – 22:00</strong> mỗi ngày, chia thành 14 khung giờ cố định 01 giờ (giờ cao điểm: <strong>17:00 – 21:00</strong>).
            </li>
            <li>
              Một đơn có thể gộp tối đa <strong>06 sân</strong>; các khung giờ chọn trên cùng một sân phải <strong>liên tiếp nhau</strong>.
            </li>
            <li>
              <strong>Không giữ chỗ ảo:</strong> chọn ô màu Vàng (<em>Đang chọn</em>) hoặc mở màn hình QR chỉ lưu tạm trên thiết bị cá nhân, chưa khóa sân. Sân chỉ khóa (chuyển Đỏ) khi bạn xác nhận hoàn tất thanh toán.
            </li>
            <li>
              Nếu hai khách xác nhận cùng một khung giờ cùng lúc, hệ thống ưu tiên đơn hoàn tất trước và <strong>không thu tiền</strong> của đơn đến sau.
            </li>
          </ul>
        </section>

        {/* 2. Gói Thường, Gói Pro & Chống đặt xen kẽ */}
        <section className="ed-terms-card" aria-labelledby="term-membership" data-reveal="up" data-reveal-delay="120">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <Crown size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">Điều 2 · BR-004, BR-005, BR-006</span>
              <h2 id="term-membership">Gói Thường, Gói Pro &amp; chống xen kẽ</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              <strong>Gói Thường (miễn phí):</strong> 80.000đ/giờ thường · 120.000đ/giờ cao điểm.
            </li>
            <li>
              <strong>Gói Pro (199.000đ / 30 ngày):</strong> 50.000đ/giờ thường · 80.000đ/giờ cao điểm. Gia hạn khi còn hạn sẽ được <strong>cộng dồn thêm 30 ngày</strong>; quyền lợi áp dụng khi ngày chơi nằm trong thời hạn gói.
            </li>
            <li>
              <strong>Quy tắc chống đặt xen kẽ:</strong> tài khoản Gói Thường vẫn đặt được ca 01 giờ và gộp nhiều sân, nhưng không được tạo <strong>khoảng trống đúng 01 giờ</strong> với ca khác của chính mình trên cùng sân trong ngày. Gói Pro không bị giới hạn này.
            </li>
            <li>
              Đơn giá từng giờ được <strong>lưu cố định</strong> tại thời điểm đặt; việc điều chỉnh bảng giá sau đó không ảnh hưởng đến các đơn đã xác nhận.
            </li>
          </ul>
        </section>

        {/* 3. Thanh toán QR */}
        <section className="ed-terms-card" aria-labelledby="term-payment" data-reveal="up" data-reveal-delay="60">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <Receipt size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">Điều 3 · BR-007, BR-011</span>
              <h2 id="term-payment">Thanh toán QR &amp; thu phần còn lại</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              Khách hàng chọn <strong>cọc 20%</strong> hoặc <strong>thanh toán 100%</strong> tổng đơn qua mã QR mô phỏng của hệ thống (không dùng ví điện tử riêng).
            </li>
            <li>
              Đóng màn hình QR khi chưa bấm xác nhận sẽ <strong>không khóa sân</strong> và không phát sinh giao dịch thu tiền.
            </li>
            <li>
              Với đơn cọc 20%, phần còn lại (<strong>80%</strong> thành tiền các sân thực nhận) được thanh toán trực tiếp tại quầy khi Check-in hoặc khi kết thúc ca chơi.
            </li>
            <li>
              Mọi khoản thanh toán và hoàn tiền đều được lưu chứng từ giao dịch để tra cứu trong mục <Link to="/my-bookings">Lịch đặt của tôi</Link>.
            </li>
          </ul>
        </section>

        {/* 4. Check-in & Quá hạn nhận sân */}
        <section className="ed-terms-card" aria-labelledby="term-checkin" data-reveal="up" data-reveal-delay="120">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <QrCode size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">Điều 4 · BR-008, BR-009</span>
              <h2 id="term-checkin">Check-in nhận sân &amp; tự hủy quá hạn</h2>
            </div>
          </div>
          <ul className="ed-terms-list">
            <li>
              Mỗi đơn được cấp <strong>01 Mã 6 chữ số</strong> (đơn 1 sân bắt đầu bằng số sân 1–6; đơn từ 2 sân bắt đầu bằng số 0) và <strong>01 Mã QR có chữ ký điện tử</strong> dùng chung cho cả đơn.
            </li>
            <li>
              <strong>Cửa sổ Check-in:</strong> từ <strong>15 phút trước</strong> đến <strong>15 phút sau</strong> giờ bắt đầu. Một lần quét QR hoặc nhập mã sẽ nhận đồng loạt mọi sân đủ điều kiện trong đơn.
            </li>
            <li>
              <strong>Quá hạn 15 phút:</strong> sau 15 phút kể từ giờ bắt đầu nếu chưa Check-in, hạng mục sân sẽ <strong>tự động hủy</strong>, không hoàn số tiền đã trả và mở lại các khung giờ chưa bắt đầu.
            </li>
          </ul>
        </section>

        {/* 5. Bảng chính sách hủy & hoàn tiền (chiếm trọn 2 cột cho dễ đọc) */}
        <section className="ed-terms-card ed-terms-card-wide" aria-labelledby="term-refund" data-reveal="up" data-reveal-delay="60">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <Clock size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">Điều 5 · BR-010, BR-012</span>
              <h2 id="term-refund">Chính sách hủy sân &amp; hoàn tiền</h2>
            </div>
          </div>

          <p className="ed-terms-desc">
            Khách hàng có thể <strong>hủy lẻ từng sân</strong> hoặc <strong>hủy cả đơn</strong> trước cửa sổ Check-in (trước giờ bắt đầu 15 phút). Các sân còn lại trong đơn giữ nguyên hiệu lực và mã nhận sân; số tiền hoàn dự kiến luôn được hiển thị trước khi bạn xác nhận hủy.
          </p>

          <div className="ed-terms-table-wrap">
            <table className="ed-terms-table">
              <thead>
                <tr>
                  <th>Tình huống</th>
                  <th>Điều kiện thời điểm</th>
                  <th>Đơn đã cọc 20%</th>
                  <th>Đơn đã trả 100%</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Khách hủy sớm</strong></td>
                  <td>Còn từ <strong>08 giờ trở lên</strong> trước giờ bắt đầu</td>
                  <td><span className="ed-terms-badge is-good">Hoàn 100% số đã trả</span></td>
                  <td><span className="ed-terms-badge is-good">Hoàn 100% số đã trả</span></td>
                </tr>
                <tr>
                  <td><strong>Khách hủy sát giờ</strong></td>
                  <td>Còn <strong>dưới 08 giờ</strong> (và trước mốc 15 phút)</td>
                  <td><span className="ed-terms-badge is-muted">Không hoàn</span></td>
                  <td><span className="ed-terms-badge is-muted">Không hoàn</span></td>
                </tr>
                <tr>
                  <td><strong>Đã vào cửa sổ Check-in</strong></td>
                  <td>Trong vòng <strong>15 phút</strong> trước giờ bắt đầu</td>
                  <td colSpan={2}>Không thể hủy trực tuyến — vui lòng liên hệ trực tiếp tại quầy</td>
                </tr>
                <tr>
                  <td><strong>Quá hạn Check-in (tự hủy)</strong></td>
                  <td>Quá <strong>15 phút</strong> sau giờ bắt đầu</td>
                  <td><span className="ed-terms-badge is-muted">Không hoàn</span></td>
                  <td><span className="ed-terms-badge is-muted">Không hoàn</span></td>
                </tr>
                <tr>
                  <td><strong>Chủ sân hủy</strong></td>
                  <td>Trước khi ca chơi hoàn tất (do sự cố cơ sở)</td>
                  <td><span className="ed-terms-badge is-good">Hoàn 100% số đã trả</span></td>
                  <td><span className="ed-terms-badge is-good">Hoàn 100% số đã trả</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. Tài khoản & Bảo mật phiên */}
        <section className="ed-terms-card ed-terms-card-wide" aria-labelledby="term-security" data-reveal="up" data-reveal-delay="60">
          <div className="ed-terms-card-head">
            <span className="ed-terms-icon" aria-hidden="true">
              <ShieldCheck size={20} weight="regular" />
            </span>
            <div>
              <span className="ed-terms-num">Điều 6 · BR-013, BR-014, FR-015</span>
              <h2 id="term-security">Tài khoản &amp; bảo mật phiên đăng nhập</h2>
            </div>
          </div>
          <ul className="ed-terms-list ed-terms-list-2col">
            <li>
              Mỗi tài khoản khách hàng đăng ký bằng họ tên, số điện thoại (10 chữ số, tự chuẩn hóa <code>+84</code> về <code>0</code>), email duy nhất và mật khẩu <strong>8–64 ký tự</strong> gồm cả chữ và số.
            </li>
            <li>
              Đăng nhập bằng <strong>email hoặc số điện thoại</strong> trên cùng một ô nhập; sai mật khẩu <strong>05 lần liên tiếp</strong> sẽ tạm khóa đăng nhập trong <strong>05 phút</strong>.
            </li>
            <li>
              Phiên đăng nhập tự động làm mới an toàn khi đang sử dụng; bấm <strong>Đăng xuất</strong> sẽ thu hồi phiên ngay lập tức để bảo vệ tài khoản trên thiết bị dùng chung.
            </li>
            <li>
              Mọi thắc mắc trong quá trình sử dụng vui lòng liên hệ trực tiếp tại quầy (783 Phạm Hữu Lầu, P6, Cao Lãnh, Đồng Tháp) hoặc qua email <strong>cskh@sporthub.vn</strong>.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
