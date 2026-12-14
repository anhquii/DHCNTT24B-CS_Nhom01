import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { IconChat, IconCourtGrid, IconHeadset } from '../components/Icons';
import { Button } from '../components/ui';

interface ChatMessage {
  id: number;
  sender: 'agent' | 'user';
  text: string;
  time: string;
}

const QUICK_TOPICS = [
  'Chính sách hủy sân & hoàn tiền?',
  'Làm sao nhận sân bằng mã QR?',
  'Ưu đãi Thẻ hội viên Pro là gì?',
];

function buildReply(question: string): string {
  const q = question.toLowerCase();
  if (q.includes('hủy') || q.includes('hoàn')) {
    return 'Theo chính sách SportHub: Hủy trước giờ chơi ≥ 08 giờ được hoàn 100% số đã trả; hủy dưới 08 giờ giữ cọc 20% (đã trả 100% thì hoàn 80%). Trong cửa sổ Check-in (15 phút trước giờ bắt đầu), đơn không thể hủy trực tuyến.';
  }
  if (q.includes('qr') || q.includes('nhận sân') || q.includes('check-in')) {
    return 'Bạn vào mục "Đơn của tôi" → chọn đơn đặt sân để lấy Mã Check-in 6 chữ số và mã QR. Xuất trình mã tại quầy trong cửa sổ Check-in (±15 phút quanh giờ bắt đầu) để nhận sân ngay!';
  }
  if (q.includes('pro') || q.includes('hội viên')) {
    return 'Thẻ hội viên Pro giảm trực tiếp 20% trên mọi khung giờ (cả giờ thường và cao điểm), đồng thời mở khóa đặt khung giờ xen kẽ linh hoạt trên cùng một sân.';
  }
  return 'Cảm ơn bạn đã liên hệ CSKH SportHub! Tư vấn viên đã ghi nhận nội dung và sẽ hỗ trợ bạn ngay, hoặc bạn có thể gọi nhanh Hotline 1900 6868 (08:00 – 22:00).';
}

export function SupportPage() {
  const { user } = useAuth();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'agent',
      text: `Xin chào${user ? ` ${user.fullName}` : ''}! Đội ngũ CSKH SportHub có thể hỗ trợ gì cho bạn hôm nay?`,
      time: 'Trực tuyến',
    },
  ]);

  const sendQuestion = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const now = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: 'user', text: trimmed, time: now },
      { id: Date.now() + 1, sender: 'agent', text: buildReply(trimmed), time: now },
    ]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div className="stack support-stack">
      <div className="page-banner">
        <div>
          <span className="badge badge-success" style={{ marginBottom: 8 }}>Hỗ trợ 08:00 – 22:00 mỗi ngày</span>
          <h1>Trung tâm CSKH trực tuyến</h1>
          <p className="muted" style={{ margin: 0 }}>
            Giải đáp nhanh về lịch sân, mã QR nhận sân, hoàn tiền hủy lịch và quyền lợi Thẻ hội viên Pro.
          </p>
        </div>
        <div className="row-gap">
          <Link to="/courts" className="btn btn-primary">
            <IconCourtGrid width={18} height={18} />
            <span>Xem lịch sân</span>
          </Link>
          <Link to="/my-bookings" className="btn btn-secondary">Kiểm tra đơn của tôi</Link>
        </div>
      </div>

      <div className="support-grid">
        <div className="card">
          <div className="row-gap" style={{ marginBottom: 8 }}>
            <span className="quick-icon quick-icon-purple" style={{ width: 42, height: 42, borderRadius: 12 }}>
              <IconHeadset width={20} height={20} />
            </span>
            <div>
              <h3 style={{ margin: 0 }}>Hotline cụm sân</h3>
              <span className="muted small">Phản hồi tức thì trong giờ mở cửa</span>
            </div>
          </div>
          <div className="money-lg" style={{ color: 'var(--primary-text)' }}>1900 6868</div>
          <p className="muted small" style={{ margin: '6px 0 0' }}>Hỗ trợ đổi sân khẩn cấp, thất lạc đồ dùng tại sân.</p>
        </div>

        <div className="card">
          <div className="row-gap" style={{ marginBottom: 8 }}>
            <span className="quick-icon quick-icon-green" style={{ width: 42, height: 42, borderRadius: 12 }}>
              <IconChat width={20} height={20} />
            </span>
            <div>
              <h3 style={{ margin: 0 }}>Email &amp; Cộng đồng</h3>
              <span className="muted small">Hợp tác CLB &amp; đặt sân cố định tháng</span>
            </div>
          </div>
          <div><strong>cskh@sporthub.vn</strong></div>
          <p className="muted small" style={{ margin: '6px 0 0' }}>Ưu đãi riêng cho CLB đặt lịch cố định theo quý và giải phong trào.</p>
        </div>
      </div>

      {/* Khung chat trực tuyến */}
      <div className="card support-chat-card">
        <div className="card-head">
          <div>
            <h2 style={{ margin: 0 }}>Trò chuyện trực tuyến</h2>
            <span className="muted small">Chọn câu hỏi gợi ý hoặc nhập nội dung cần hỗ trợ</span>
          </div>
          <div className="row-gap">
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                className="chip"
                onClick={() => sendQuestion(topic)}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        <div className="support-chat-box" aria-live="polite">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`chat-bubble ${m.sender === 'agent' ? 'chat-bubble-agent' : 'chat-bubble-user'}`}
            >
              <div>{m.text}</div>
            </div>
          ))}
        </div>

        <form className="chat-input-row" onSubmit={handleSubmit}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Nhập câu hỏi của bạn (VD: Chính sách hủy sân trước 8 tiếng)..."
            aria-label="Nội dung tin nhắn hỗ trợ"
          />
          <Button type="submit">Gửi tin nhắn</Button>
        </form>
      </div>

      {/* Câu hỏi thường gặp */}
      <div className="card support-faq-card">
        <h2>Câu hỏi thường gặp</h2>
        <div className="faq-list">
          <details className="faq-item" open>
            <summary>1. Chính sách hủy sân và hoàn tiền hoạt động như thế nào?</summary>
            <p>
              Bạn có thể hủy từng sân lẻ trong đơn hoặc hủy toàn bộ đơn tại trang <strong>Đơn của tôi</strong>.
              Hủy trước giờ chơi từ 8 giờ trở lên: hoàn 100%. Hủy dưới 8 giờ trước giờ chơi: giữ phí cọc 20%, hoàn 80%.
              Trong vòng 15 phút trước giờ bắt đầu (cửa sổ Check-in): không thể hủy trực tuyến.
            </p>
          </details>
          <details className="faq-item">
            <summary>2. Tại sao gói Thường không chọn được 2 khung giờ cách nhau 1 tiếng trống?</summary>
            <p>
              Để tránh tạo các khung giờ lẻ 1 tiếng khó ghép lịch trên cùng một sân, tài khoản hạng Thường không đặt xen kẽ
              bỏ trống 1 giờ (ví dụ đặt 18h và 20h, bỏ trống 19h). Bạn có thể chọn khung giờ liền mạch hoặc nâng cấp
              <strong> Thẻ hội viên Pro</strong> để đặt tự do không giới hạn và được giảm thêm 20%.
            </p>
          </details>
          <details className="faq-item">
            <summary>3. Nhận sân tại quầy cần chuẩn bị gì?</summary>
            <p>
              Chỉ cần mở chi tiết đơn trong mục <strong>Đơn của tôi</strong>, đưa mã QR hoặc đọc mã Check-in gồm 6 chữ số cho
              nhân viên trực sân trong cửa sổ Check-in (±15 phút quanh giờ bắt đầu).
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
