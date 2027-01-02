import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface QrCodeProps {
  value: string;
  size?: number;
  label?: string;
  /** Đường dẫn ảnh VietQR Quick Link cho thanh toán chuyển khoản. */
  vietQrUrl?: string | null;
}

/**
 * Component Mã QR dùng chung cho Thanh toán VietQR (UC-05, UC-06) và Check-in (UC-07).
 * Khi có vietQrUrl sẽ hiển thị trực tiếp ảnh VietQR (tự fallback sang QR SVG nếu mất mạng).
 */
export function QrCode({
  value,
  size = 164,
  label = 'Mã QR SportHub',
  vietQrUrl = null,
}: QrCodeProps) {
  const [vietQrFailed, setVietQrFailed] = useState(false);

  const showVietQr = Boolean(vietQrUrl) && !vietQrFailed;

  return (
    <div className="qr-code-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div role="img" aria-label={label} className="qr-code-wrap">
        {showVietQr && vietQrUrl ? (
          <img
            src={vietQrUrl}
            alt={label}
            width={size + 56}
            style={{ maxWidth: '100%', height: 'auto', borderRadius: 8, display: 'block' }}
            onError={() => setVietQrFailed(true)}
          />
        ) : (
          <QRCodeSVG value={value} size={size} includeMargin />
        )}
      </div>
    </div>
  );
}
