import { useEffect, useRef } from 'react';
import { Check, X } from '@phosphor-icons/react';
import { QrCode } from '../../shared/QrCode';
import { formatDateShort, formatMoney, hourRange, pad2 } from '../../lib/format';
import type { CourtSelectionGroup } from '../uc-04-dat-san/onlineBookingApi';
import type { BookingQrDto, BookingReceiptDto } from './bookingPaymentApi';
import styles from './BookingPayment.module.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function summarizeGroups(groups: CourtSelectionGroup[]): string {
  if (groups.length === 0) return '';
  const names = groups.map((g) => g.courtName).join(', ');
  const first = groups[0];
  const sameHours = groups.every(
    (g) => g.hours.length === first.hours.length && g.hours.every((h, i) => h === first.hours[i]),
  );
  if (sameHours && first.hours.length > 0) {
    return `${names} · ${hourRange(first.hours[0], first.hours[first.hours.length - 1] + 1)}`;
  }
  return groups
    .map((g) => `${g.courtName} (${hourRange(g.hours[0], g.hours[g.hours.length - 1] + 1)})`)
    .join(', ');
}

function checkInWindowText(groups: CourtSelectionGroup[], playDate: string): string {
  const earliestHour = Math.min(...groups.flatMap((g) => g.hours));
  if (!Number.isFinite(earliestHour)) return formatDateShort(playDate);
  const startMinus15 = `${pad2(earliestHour - 1)}:45`;
  const startPlus15 = `${pad2(earliestHour)}:15`;
  return `Hiệu lực: ${startMinus15} – ${startPlus15} (${formatDateShort(playDate)})`;
}

interface BookingQrModalProps {
  open: boolean;
  qr: BookingQrDto | null;
  playDate: string;
  groups: CourtSelectionGroup[];
  payInFull: boolean;
  confirming: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function BookingQrModal({
  open,
  qr,
  playDate,
  groups,
  payInFull,
  confirming,
  onClose,
  onConfirm,
}: BookingQrModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const nodes = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open]);

  if (!open || !qr) return null;

  const title = payInFull ? 'Quét mã QR để thanh toán 100%' : 'Quét mã QR để đặt cọc';
  const summaryLine = `${summarizeGroups(groups)} · ${formatDateShort(playDate)}`;

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !confirming) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div className={styles.dialogHead}>
          <h3 className={styles.dialogTitle}>{title}</h3>
          <button
            type="button"
            className={styles.closeIconBtn}
            aria-label="Đóng hộp thoại QR"
            disabled={confirming}
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.qrBox}>
          <QrCode
            value={qr.qrContent}
            vietQrUrl={`https://img.vietqr.io/image/MB-0900000000-compact2.png?amount=${qr.amount}&addInfo=${encodeURIComponent(qr.qrReference)}&accountName=SPORTHUB`}
            size={168}
            label={`Mã QR thanh toán ${qr.qrReference}`}
          />
          <p className={styles.qrAmount}>{formatMoney(qr.amount)}</p>
          <p className={styles.qrCourts}>{summaryLine}</p>
          <p className={styles.qrRef}>Mã giao dịch: {qr.qrReference}</p>
        </div>

        <p className={styles.simNote}>
          Quét mã VietQR bằng ứng dụng ngân hàng. Sân chỉ được khóa khi bạn bấm xác nhận bên dưới.
        </p>

        <div className={styles.dialogActions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            disabled={confirming}
            onClick={onClose}
          >
            Đóng
          </button>
          <button
            type="button"
            className={styles.primaryBtn}
            disabled={confirming}
            aria-busy={confirming || undefined}
            onClick={onConfirm}
          >
            {confirming ? 'Đang xác nhận...' : 'Tôi đã thanh toán'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface BookingReceiptViewProps {
  receipt: BookingReceiptDto;
  playDate: string;
  groups: CourtSelectionGroup[];
  payInFull: boolean;
  onViewMyBookings: () => void;
  onBookAnother: () => void;
}

export function BookingReceiptView({
  receipt,
  playDate,
  groups,
  payInFull,
  onViewMyBookings,
  onBookAnother,
}: BookingReceiptViewProps) {
  return (
    <section className={styles.receiptWrap} aria-label="Biên nhận đặt sân thành công">
      <div className={styles.successTag}>
        <Check size={14} weight="bold" aria-hidden="true" />
        <span>Đặt sân thành công · Đã khóa lịch</span>
      </div>

      <h2 className={styles.receiptHeading}>Đưa mã này tại quầy khi nhận sân</h2>

      <div className={styles.passCard}>
        <div className={styles.codeCol}>
          <p className={styles.codeEyebrow}>MÃ NHẬN SÂN 6 SỐ</p>
          <p className={styles.codeDigits} data-testid="receipt-checkin-code">
            {receipt.checkInCode}
          </p>
          <p className={styles.codeWindow}>{checkInWindowText(groups, playDate)}</p>
        </div>
        <QrCode value={receipt.qrPayload} size={96} label={`Mã QR nhận sân ${receipt.checkInCode}`} />
      </div>

      <div className={styles.summaryRows}>
        <div className={styles.summaryRow}>
          <span className={styles.summaryKey}>Sân đã đặt</span>
          <span className={styles.summaryVal}>{summarizeGroups(groups)}</span>
        </div>
        <div className={styles.summaryRow}>
          <span className={styles.summaryKey}>
            {payInFull ? 'Đã thanh toán đủ (100%)' : 'Đã thanh toán cọc (20%)'}
          </span>
          <span className={styles.summaryVal}>{formatMoney(receipt.paidAmount)}</span>
        </div>
        <div className={styles.summaryRow}>
          <span className={styles.summaryKey}>
            {payInFull ? 'Còn thanh toán tại quầy' : 'Còn thanh toán tại quầy (80%)'}
          </span>
          <span className={styles.summaryVal}>{formatMoney(receipt.remainingAmount)}</span>
        </div>
      </div>

      <div className={styles.receiptBtns}>
        <button type="button" className={styles.primaryBtn} onClick={onViewMyBookings}>
          Xem Lịch đặt của tôi
        </button>
        <button type="button" className={styles.secondaryBtn} onClick={onBookAnother}>
          Đặt thêm sân khác
        </button>
      </div>
    </section>
  );
}

export interface ActionableBookingError {
  code: string;
  status?: number;
  title: string;
  description: string;
  actionLabel: string;
  primaryAction?: boolean;
  onAction: () => void;
}

export function BookingErrorBanner({ error }: { error: ActionableBookingError }) {
  return (
    <div className={styles.errorBanner} role="alert">
      <div className={styles.errorCopy}>
        <p className={styles.errorCode}>
          {error.code}
          {error.status ? ` · HTTP ${error.status}` : ''}
        </p>
        <p className={styles.errorTitle}>{error.title}</p>
        <p className={styles.errorDesc}>{error.description}</p>
      </div>
      <button
        type="button"
        className={`${styles.errorActionBtn} ${error.primaryAction ? styles.errorActionBtnPrimary : ''}`}
        onClick={error.onAction}
      >
        {error.actionLabel}
      </button>
    </div>
  );
}
