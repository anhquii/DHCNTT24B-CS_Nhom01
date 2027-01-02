import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from '@phosphor-icons/react';
import { ApiError } from '../../lib/client';
import { formatMoney, formatShiftedTimeVn, formatTimeVn, pad2 } from '../../lib/format';
import { useToast } from '../../shared/toastContext';
import { ownerDispatchApi, type CheckInResultDto } from './ownerDispatchApi';
import styles from './CheckInModal.module.css';

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface CheckInModalProps {
  open: boolean;
  initialCode?: string;
  courtNameById?: Map<number, string>;
  onClose: () => void;
  onCheckedIn: (result: CheckInResultDto) => void;
}

export function CheckInModal({
  open,
  initialCode = '',
  courtNameById,
  onClose,
  onCheckedIn,
}: CheckInModalProps) {
  const toast = useToast();
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState<CheckInResultDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCode(initialCode);
    setPreview(null);
    setError(null);
    if (initialCode.trim()) {
      void lookup(initialCode.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCode]);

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
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open]);

  const lookup = async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setError('Vui lòng nhập Mã nhận sân 6 chữ số hoặc dán nội dung QR.');
      return;
    }
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const res = await ownerDispatchApi.previewCheckIn(trimmed);
      setPreview(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.message} (${err.code})`);
      } else {
        setError('Không tra cứu được mã nhận sân.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitLookup = (e: FormEvent) => {
    e.preventDefault();
    void lookup(code);
  };

  const handleConfirm = async () => {
    const target = code.trim() || preview?.checkInCode || '';
    if (!target) return;
    setConfirming(true);
    setError(null);
    try {
      const res = await ownerDispatchApi.confirmCheckIn(target);
      toast.show(`Đã Check-in ${pad2(res.items.length)} sân cho mã ${res.checkInCode}.`, 'success');
      onCheckedIn(res);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.message} (${err.code})`);
      } else {
        setError('Xác nhận Check-in thất bại.');
      }
    } finally {
      setConfirming(false);
    }
  };

  if (!open) return null;

  const firstItem = preview?.items[0];
  const windowLabel = firstItem
    ? ` (${formatShiftedTimeVn(firstItem.startTime, -15)} – ${formatShiftedTimeVn(firstItem.startTime, 15)})`
    : '';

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
        aria-label="Check-in nhận sân bằng Mã 6 số hoặc QR"
        tabIndex={-1}
      >
        <div className={styles.head}>
          <h3 className={styles.title}>Check-in mã / QR</h3>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="Đóng hộp thoại Check-in"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p className={styles.subtitle}>
          Nhập Mã nhận sân 6 chữ số hoặc quét/dán chuỗi QR có chữ ký để kiểm tra các sân trong cửa sổ ±15 phút.
        </p>

        <form className={styles.inputRow} onSubmit={handleSubmitLookup}>
          <label className={styles.label} htmlFor="owner-checkin-input">
            Mã nhận sân 6 số hoặc chuỗi QR
          </label>
          <div className={styles.codeInputRow}>
            <input
              ref={inputRef}
              id="owner-checkin-input"
              type="text"
              className={styles.input}
              placeholder="Ví dụ: 084910"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
            />
            <button type="submit" className={styles.lookupBtn} disabled={loading || confirming}>
              {loading ? 'Đang tra...' : 'Kiểm tra'}
            </button>
          </div>
        </form>

        {error && (
          <div className={styles.errorBox} role="alert">
            {error}
          </div>
        )}

        {preview && (
          <div className={styles.previewCard}>
            <h4 className={styles.previewHeading}>Nhận sân đồng loạt · Mã {preview.checkInCode}</h4>
            <p className={styles.previewNote}>
              {pad2(preview.items.length)} hạng mục nằm trong cửa sổ hợp lệ ±15 phút{windowLabel}:
            </p>

            <div className={styles.itemList}>
              {preview.items.map((item) => {
                const courtLabel = courtNameById?.get(item.courtId) ?? `Sân ${item.courtId}`;
                return (
                  <div key={item.itemId} className={styles.itemRow}>
                    <span className={styles.itemCourt}>
                      {courtLabel} · {formatTimeVn(item.startTime)} – {formatTimeVn(item.endTime)}
                    </span>
                    <span className={styles.itemMoney}>
                      {item.remainingAmount > 0
                        ? `Còn thu ${formatMoney(item.remainingAmount)}`
                        : 'Đã thu đủ 100%'}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className={styles.totalDue}>
              Tổng còn phải thu tại quầy: {formatMoney(preview.remainingAmount)}
            </p>

            <button
              type="button"
              className={styles.confirmBtn}
              disabled={confirming}
              aria-busy={confirming || undefined}
              onClick={() => void handleConfirm()}
            >
              {confirming
                ? 'Đang xác nhận...'
                : `Xác nhận Check-in ${pad2(preview.items.length)} sân`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
