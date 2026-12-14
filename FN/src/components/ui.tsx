import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { useEffect, useId, useState } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { BOOKING_WINDOW_DAYS, clampIsoDate, formatDateShort, formatMoney, toIsoDate, addDays } from '../utils/format';

// ===== Button =====
type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  block?: boolean;
  /** Lý do vô hiệu hóa bằng chữ (file 05 mục 2 & 4). */
  disabledReason?: string;
}
export function Button({
  variant = 'primary',
  loading,
  block,
  disabled,
  disabledReason,
  children,
  className = '',
  ...rest
}: ButtonProps) {
  const reasonId = useId();
  const isDisabled = Boolean(disabled || loading);
  return (
    <>
      <button
        className={`btn btn-${variant} ${block ? 'btn-block' : ''} ${className}`}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        aria-describedby={isDisabled && disabledReason ? reasonId : rest['aria-describedby']}
        title={isDisabled && disabledReason ? disabledReason : rest.title}
        {...rest}
      >
        {loading && <span className="spinner spinner-sm" aria-hidden="true" />}
        {children}
      </button>
      {isDisabled && disabledReason && (
        <small id={reasonId} className="hint" role="note">
          {disabledReason}
        </small>
      )}
    </>
  );
}

// ===== Field =====
interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}
export function Field({ label, error, hint, id, ...rest }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={`field ${error ? 'field-error' : ''}`}>
      <label htmlFor={inputId}>{label}</label>
      <input id={inputId} aria-invalid={!!error} aria-describedby={error ? `${inputId}-err` : undefined} {...rest} />
      {error ? <small id={`${inputId}-err`} className="error-text">{error}</small> : hint && <small className="hint">{hint}</small>}
    </div>
  );
}

// ===== DatePicker =====
/** Ngày hôm nay theo giờ máy, tự cập nhật theo thời gian thực khi qua nửa đêm (kể cả khi tab được mở lại/focus). */
export function useLiveToday(): string {
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  useEffect(() => {
    const sync = () => setToday(toIsoDate(new Date()));
    const msToMidnight = () => {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() + 1000;
    };
    let timeout: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timeout = setTimeout(() => {
        sync();
        schedule();
      }, msToMidnight());
    };
    schedule();
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', sync);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', sync);
    };
  }, []);
  return today;
}

interface DatePickerProps {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  label?: string;
}
export function DatePicker({ value, onChange, min, max, label = 'Chọn ngày' }: DatePickerProps) {
  const today = useLiveToday();
  // Chỉ cho phép đặt từ hôm nay đến tối đa BOOKING_WINDOW_DAYS ngày tới — kể cả khi caller truyền khoảng rộng hơn.
  const effectiveMin = min && min > today ? min : today;
  const ruleMax = addDays(today, BOOKING_WINDOW_DAYS);
  const callerMax = max && max < ruleMax ? max : ruleMax;
  const effectiveMax = callerMax < effectiveMin ? effectiveMin : callerMax;
  const clamp = (iso: string) => clampIsoDate(iso, effectiveMin, effectiveMax);

  // Tự kẹp giá trị về trong khoảng cho phép khi khoảng ngày trượt theo thời gian thực (vd qua nửa đêm).
  useEffect(() => {
    if (value && clamp(value) !== value) onChange(clamp(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, effectiveMin, effectiveMax]);

  const canPrev = value > effectiveMin;
  const canNext = value < effectiveMax;
  return (
    <div className="datepicker">
      <div className="datepicker-controls">
        <Button variant="ghost" className="datepicker-nav" aria-label="Ngày trước" disabled={!canPrev} onClick={() => onChange(clamp(addDays(value, -1)))}>
          <CaretLeft size={18} aria-hidden="true" />
        </Button>
        <label className="sr-only" htmlFor="dp">{label}</label>
        <input
          id="dp"
          type="date"
          value={value}
          min={effectiveMin}
          max={effectiveMax}
          onChange={(e) => e.target.value && onChange(clamp(e.target.value))}
        />
        <span className="datepicker-vn-label" data-testid="datepicker-formatted">
          {formatDateShort(value)}
        </span>
        <Button variant="ghost" className="datepicker-nav" aria-label="Ngày sau" disabled={!canNext} onClick={() => onChange(clamp(addDays(value, 1)))}>
          <CaretRight size={18} aria-hidden="true" />
        </Button>
        {value !== today && <Button variant="secondary" className="datepicker-today" onClick={() => onChange(today)}>Hôm nay</Button>}
      </div>
    </div>
  );
}

// ===== MoneyText =====
export function MoneyText({ value, className = '' }: { value: number; className?: string }) {
  return <span className={`money ${className}`}>{formatMoney(value)}</span>;
}

// ===== StatusBadge (đủ 06 trạng thái SRS mục 4) =====
const STATUS_LABEL: Record<string, { text: string; tone: string }> = {
  CONFIRMED: { text: 'Đã xác nhận', tone: 'success' },
  CHECKED_IN: { text: 'Đã nhận sân', tone: 'info' },
  COMPLETED: { text: 'Hoàn tất', tone: 'muted' },
  CANCELLED_BY_USER: { text: 'Khách đã hủy', tone: 'danger' },
  CANCELLED_BY_OWNER: { text: 'Chủ sân hủy', tone: 'danger' },
  NO_SHOW_CANCELLED: { text: 'Quá hạn nhận sân', tone: 'danger' },
  PENDING: { text: 'Chờ thanh toán', tone: 'warning' },
  SUCCESS: { text: 'Thành công', tone: 'success' },
  FAILED: { text: 'Thất bại', tone: 'danger' },
  EXPIRED: { text: 'Hết hạn', tone: 'muted' },
  PRO: { text: 'PRO', tone: 'pro' },
  REGULAR: { text: 'Thường', tone: 'muted' },
  OWNER: { text: 'CHỦ SÂN', tone: 'pro' },
  ACTIVE: { text: 'Đang hoạt động', tone: 'success' },
  MAINTENANCE: { text: 'Bảo trì', tone: 'warning' },
};
export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABEL[status] ?? { text: status, tone: 'muted' };
  return <span className={`badge badge-${s.tone}`}>{s.text}</span>;
}

// ===== Table =====
export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
}
export function Table<T>({ columns, rows, rowKey }: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string | number }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>{columns.map((c) => <th key={c.key} style={{ textAlign: c.align }}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => <td key={c.key} data-label={typeof c.header === 'string' ? c.header : ''} style={{ textAlign: c.align }}>{c.render(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
