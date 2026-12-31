import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface QrCodeProps {
  value: string;
  size?: number;
  label?: string;
  /** Đường dẫn ảnh VietQR Quick Link (tùy chọn cho kịch bản demo thanh toán). */
  vietQrUrl?: string | null;
  /** Chế độ mặc định khi có vietQrUrl: 'simulated' (mặc định) hoặc 'vietqr'. */
  defaultMode?: 'simulated' | 'vietqr';
}

/**
 * Component Mã QR dùng chung cho Thanh toán QR (UC-05, UC-06) và Check-in (UC-07).
 * Giữ nguyên QR mô phỏng mặc định; khi có vietQrUrl cho phép chuyển đổi sang VietQR (tự fallback nếu mất mạng).
 */
export function QrCode({
  value,
  size = 164,
  label = 'Mã QR SportHub',
  vietQrUrl = null,
  defaultMode = 'simulated',
}: QrCodeProps) {
  const [mode, setMode] = useState<'simulated' | 'vietqr'>(
    vietQrUrl && defaultMode === 'vietqr' ? 'vietqr' : 'simulated',
  );
  const [vietQrFailed, setVietQrFailed] = useState(false);

  const showVietQr = Boolean(vietQrUrl) && mode === 'vietqr' && !vietQrFailed;

  return (
    <div className="qr-code-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      {vietQrUrl && (
        <div role="tablist" aria-label="Chọn chế độ mã QR" style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            role="tab"
            aria-selected={!showVietQr}
            className={`btn btn-sm ${!showVietQr ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMode('simulated')}
          >
            QR mô phỏng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={showVietQr}
            className={`btn btn-sm ${showVietQr ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => {
              setVietQrFailed(false);
              setMode('vietqr');
            }}
          >
            VietQR (Demo)
          </button>
        </div>
      )}

      <div role="img" aria-label={label} className="qr-code-wrap">
        {showVietQr && vietQrUrl ? (
          <img
            src={vietQrUrl}
            alt={label}
            width={size + 36}
            style={{ maxWidth: '100%', height: 'auto', borderRadius: 8, display: 'block' }}
            onError={() => {
              setVietQrFailed(true);
              setMode('simulated');
            }}
          />
        ) : (
          <QRCodeSVG value={value} size={size} includeMargin />
        )}
      </div>

      {vietQrFailed && (
        <span className="muted small">
          Không tải được ảnh VietQR (mất mạng) — đã tự chuyển về QR mô phỏng.
        </span>
      )}
    </div>
  );
}
