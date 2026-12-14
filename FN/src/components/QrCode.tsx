import { QRCodeSVG } from 'qrcode.react';

interface QrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

/**
 * Component Mã QR dùng chung cho Thanh toán QR (UC-05, UC-06) và Check-in (UC-07).
 * Nhóm trưởng (A) có thể mở rộng hoặc thay thế trực tiếp tại đây mà không phải sửa các màn của B.
 */
export function QrCode({ value, size = 164, label = 'Mã QR SportHub' }: QrCodeProps) {
  return (
    <div role="img" aria-label={label} className="qr-code-wrap">
      <QRCodeSVG value={value} size={size} includeMargin />
    </div>
  );
}
