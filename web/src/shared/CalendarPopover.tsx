import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarBlank, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { pad2 } from '../lib/format';
import styles from './CalendarPopover.module.css';

interface CalendarPopoverProps {
  value: string;
  today: string;
  min?: string;
  max?: string;
  label: string;
  ariaLabel: string;
  triggerClassName?: string;
  align?: 'left' | 'right';
  onChange: (iso: string) => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function parseIso(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m, day: d };
}

function toIso(year: number, month: number, day: number): string {
  const dt = new Date(year, month - 1, day);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

export function CalendarPopover({
  value,
  today,
  min,
  max,
  label,
  ariaLabel,
  triggerClassName = '',
  align = 'left',
  onChange,
}: CalendarPopoverProps) {
  const [open, setOpen] = useState(false);
  const initial = parseIso(value || today);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const current = parseIso(value || today);
        setViewYear(current.year);
        setViewMonth(current.month);
      }
      return next;
    });
  };

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth() + 1);
  };

  const cells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth - 1, 1);
    // Thứ Hai = 0, Chủ Nhật = 6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      const dayNum = idx - startOffset + 1;
      const dt = new Date(viewYear, viewMonth - 1, dayNum);
      const iso = toIso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
      const inCurrentMonth = dt.getMonth() + 1 === viewMonth && dt.getFullYear() === viewYear;
      const disabled = Boolean((min && iso < min) || (max && iso > max));
      return { iso, day: dt.getDate(), inCurrentMonth, disabled };
    });
  }, [viewYear, viewMonth, min, max]);

  const firstDayOfCurrentMonth = toIso(viewYear, viewMonth, 1);
  const lastDayOfCurrentMonth = toIso(viewYear, viewMonth, new Date(viewYear, viewMonth, 0).getDate());
  const canPrevMonth = !min || firstDayOfCurrentMonth > min;
  const canNextMonth = !max || lastDayOfCurrentMonth < max;
  const canPickToday = (!min || today >= min) && (!max || today <= max);

  const handleSelect = (iso: string) => {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={rootRef} className={styles.wrapper}>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${triggerClassName}`}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggleOpen}
      >
        <CalendarBlank size={15} weight="bold" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className={`${styles.popover} ${align === 'right' ? styles.popoverRight : ''}`}
        >
          <div className={styles.header}>
            <button
              type="button"
              className={styles.navBtn}
              aria-label="Tháng trước"
              disabled={!canPrevMonth}
              onClick={() => shiftMonth(-1)}
            >
              <CaretLeft size={14} aria-hidden="true" />
            </button>
            <span className={styles.monthTitle}>
              Tháng {pad2(viewMonth)}/{viewYear}
            </span>
            <button
              type="button"
              className={styles.navBtn}
              aria-label="Tháng sau"
              disabled={!canNextMonth}
              onClick={() => shiftMonth(1)}
            >
              <CaretRight size={14} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.weekdays} aria-hidden="true">
            {WEEKDAYS.map((w) => (
              <span key={w} className={styles.weekday}>
                {w}
              </span>
            ))}
          </div>

          <div className={styles.daysGrid} role="grid" aria-label={`Lịch tháng ${pad2(viewMonth)} năm ${viewYear}`}>
            {cells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.disabled}
                  aria-label={`Ngày ${cell.day} tháng ${pad2(parseIso(cell.iso).month)} năm ${parseIso(cell.iso).year}`}
                  aria-pressed={isSelected}
                  className={`${styles.dayBtn} ${!cell.inCurrentMonth ? styles.dayOutside : ''} ${
                    isToday && !isSelected ? styles.dayToday : ''
                  } ${isSelected ? styles.daySelected : ''}`}
                  onClick={() => handleSelect(cell.iso)}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.todayBtn}
              disabled={!canPickToday || value === today}
              onClick={() => handleSelect(today)}
            >
              Hôm nay
            </button>
            <button type="button" className={styles.closeBtn} onClick={() => setOpen(false)}>
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
