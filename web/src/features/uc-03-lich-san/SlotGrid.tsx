import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock } from '@phosphor-icons/react';
import type { CourtScheduleDto, DispatchSubStatus, Role, SlotDto, Tier } from '../../lib/types';
import { SRS_ERRORS } from '../../lib/errors';
import { formatMoney, pad2 } from '../../lib/format';
import { getCourtSubtitle } from '../../lib/courtMeta';

export interface SelectedSlot {
  courtId: number;
  courtName: string;
  date: string;
  hour: number;
  price: number;
}

export const slotKey = (courtId: number, hour: number) => `${courtId}-${hour}`;

const DISPATCH_SUB_LABEL: Record<DispatchSubStatus, string> = {
  WAITING_CHECKIN: 'Chờ nhận',
  CHECKED_IN: 'Đã nhận',
  UNPAID: 'Chưa thu',
};

/**
 * Kiểm tra quy tắc đặt xen kẽ 1 giờ cho Gói Thường (BR-006, E-SportHub-003):
 * trên cùng một sân trong cùng một ngày, nếu chọn hai khung giờ cách nhau đúng 1 tiếng (vd 9h và 11h bỏ trống 10h) thì chặn.
 */
export function hasAlternateHourGap(slots: SelectedSlot[], courtId: number): boolean {
  const hours = slots
    .filter((s) => s.courtId === courtId)
    .map((s) => s.hour)
    .sort((a, b) => a - b);
  for (let i = 1; i < hours.length; i++) {
    if (hours[i] - hours[i - 1] === 2) return true;
  }
  return false;
}

interface SlotGridProps {
  date: string;
  openHour: number;
  closeHour: number;
  courts: CourtScheduleDto[];
  tier: Tier;
  /** Vai trò người xem (file 05 mục 3): CUSTOMER hoặc OWNER (cho phép bấm ô đang diễn ra D-01 và ô Đỏ điều phối). */
  role?: Role;
  selected: SelectedSlot[];
  onToggle: (slot: SelectedSlot) => void;
  /** Callback khi Chủ sân bấm vào ô Đỏ (Đã đặt) để mở thao tác điều phối (UC-09..13). */
  onSelectBookedSlot?: (court: CourtScheduleDto, slot: SlotDto) => void;
  onRejected?: (code: string, message: string) => void;
  activeCourtId?: number;
  onSelectCourt?: (courtId: number) => void;
  selectionPanel?: ReactNode;
  dateControl?: ReactNode;
  periodFilter?: 'all' | 'morning' | 'afternoon' | 'evening';
}

export function SlotGrid({
  date,
  openHour,
  closeHour,
  courts,
  tier,
  role = 'CUSTOMER',
  selected,
  onToggle,
  onSelectBookedSlot,
  onRejected,
  activeCourtId,
  onSelectCourt,
  selectionPanel,
  dateControl,
  periodFilter = 'all',
}: SlotGridProps) {
  const [internalCourtId, setInternalCourtId] = useState<number>(() => courts[0]?.courtId ?? 1);
  const slotBtnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const currentCourtId = activeCourtId ?? internalCourtId;
  const activeCourt = courts.find((c) => c.courtId === currentCourtId) ?? courts[0];

  useEffect(() => {
    if (activeCourtId === undefined && courts.length > 0 && !courts.some((c) => c.courtId === internalCourtId)) {
      setInternalCourtId(courts[0].courtId);
    }
  }, [activeCourtId, courts, internalCourtId]);

  if (!activeCourt) return null;

  const hours: number[] = [];
  for (let h = openHour; h < closeHour; h++) hours.push(h);
  const visibleHours = hours.filter((hour) => {
    if (periodFilter === 'morning') return hour < 12;
    if (periodFilter === 'afternoon') return hour >= 12 && hour < 17;
    if (periodFilter === 'evening') return hour >= 17;
    return true;
  });

  const selectedSet = new Set(selected.map((s) => slotKey(s.courtId, s.hour)));

  const handleSelectCourt = (courtId: number) => {
    if (onSelectCourt) onSelectCourt(courtId);
    else setInternalCourtId(courtId);
  };

  const handleClick = (court: CourtScheduleDto, slot: SlotDto) => {
    // D-01: Chủ sân bấm được ô giờ đang diễn ra (chưa đặt) để tạo đơn tại quầy
    const canOwnerBookOngoing = role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing;

    if (slot.status === 'PAST' && !canOwnerBookOngoing) {
      onRejected?.('E-SportHub-001', SRS_ERRORS['E-SportHub-001']);
      return;
    }

    if (slot.status === 'BOOKED') {
      if (role === 'OWNER') {
        onSelectBookedSlot?.(court, slot);
        return;
      }
      onRejected?.('E-SportHub-002', SRS_ERRORS['E-SportHub-002']);
      return;
    }

    const item: SelectedSlot = {
      courtId: court.courtId,
      courtName: court.courtName,
      date,
      hour: slot.hour,
      price: slot.price,
    };

    const isSelected = selectedSet.has(slotKey(court.courtId, slot.hour));
    // BR-006: chỉ áp dụng chống đặt xen kẽ cho Khách hàng Gói Thường
    if (role === 'CUSTOMER' && tier === 'REGULAR') {
      const next = isSelected
        ? selected.filter((s) => slotKey(s.courtId, s.hour) !== slotKey(court.courtId, slot.hour))
        : [...selected, item];
      if (hasAlternateHourGap(next, court.courtId)) {
        onRejected?.('E-SportHub-003', SRS_ERRORS['E-SportHub-003']);
        return;
      }
    }

    onToggle(item);
  };

  /** Điều hướng giữa các ô giờ bằng phím mũi tên (file 05 mục 6). */
  const handleSlotKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = Math.min(visibleHours.length - 1, index + 1);
    else if (e.key === 'ArrowLeft') nextIndex = Math.max(0, index - 1);
    else if (e.key === 'ArrowDown') nextIndex = Math.min(visibleHours.length - 1, index + 2);
    else if (e.key === 'ArrowUp') nextIndex = Math.max(0, index - 2);

    if (nextIndex !== null && nextIndex !== index) {
      e.preventDefault();
      const targetHour = visibleHours[nextIndex];
      slotBtnRefs.current.get(targetHour)?.focus();
    }
  };

  const availableCount = activeCourt.slots.filter((s) => visibleHours.includes(s.hour) && s.status === 'AVAILABLE').length;

  return (
    <div className="court-grid-shell">
      {courts.length > 1 && (
        <div className="court-topbar">
          <Link to="/" className="back-3d-btn">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Quay lại</span>
          </Link>
          <div className="court-pills-bar" role="tablist" aria-label="Chọn sân cầu lông">
            {courts.map((c) => {
              const isCurrent = c.courtId === activeCourt.courtId;
              const pickedCount = selected.filter((s) => s.courtId === c.courtId).length;
              return (
                <button
                  key={c.courtId}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  className={`court-pill ${isCurrent ? 'active' : ''}`}
                  onClick={() => handleSelectCourt(c.courtId)}
                >
                  <span>{c.courtName}</span>
                  {pickedCount > 0 && <span className="court-pill-count">{pickedCount}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="court-booking-card">
        <div className="court-booking-head">
          <div className="court-booking-title-group">
            <div className="court-num-badge" aria-hidden="true">{activeCourt.courtId}</div>
            <div>
              <h2 className="court-booking-title">Lưới đặt sân — {activeCourt.courtName}</h2>
              <div className="court-booking-sub">{getCourtSubtitle(activeCourt.courtId)}</div>
            </div>
          </div>

          {dateControl}

          <div className="court-booking-pills">
            <span className="court-avail-pill">
              <Clock size={16} aria-hidden="true" />
              <span>Còn {availableCount}/{visibleHours.length} giờ trống</span>
            </span>
          </div>
        </div>

        {/* Đúng 04 màu trạng thái theo BR-007 & file 05 mục 3 (không dùng "Giữ") */}
        <div className="court-legend-box" aria-label="Chú thích trạng thái">
          <div className="court-legend-row">
            <span className="c-legend-item">
              <i className="c-swatch c-swatch-free" aria-hidden="true" />
              <span>Trống</span>
            </span>
            <span className="c-legend-item">
              <i className="c-swatch c-swatch-selected" aria-hidden="true" />
              <span>Đang chọn</span>
            </span>
            <span className="c-legend-item">
              <i className="c-swatch c-swatch-booked" aria-hidden="true" />
              <span>Đã đặt</span>
            </span>
            <span className="c-legend-item">
              <i className="c-swatch c-swatch-past" aria-hidden="true" />
              <span>Quá giờ</span>
            </span>
          </div>
        </div>

        <div className="court-slot-grid">
          {visibleHours.map((h, idx) => {
            const slot = activeCourt.slots.find((s) => s.hour === h);
            if (!slot) return null;

            const isSelected = selectedSet.has(slotKey(activeCourt.courtId, slot.hour));
            const isOwnerOngoing = role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing;
            const isDisabledForRole =
              (slot.status === 'PAST' && !isOwnerOngoing) ||
              (slot.status === 'BOOKED' && role === 'CUSTOMER');

            const visualClass = isSelected
              ? 'is-selected'
              : slot.status === 'AVAILABLE' || isOwnerOngoing
                ? 'is-free'
                : slot.status === 'BOOKED'
                  ? `is-booked ${role === 'OWNER' ? 'is-clickable' : ''}`
                  : 'is-past';

            let statusLabel: string;
            if (isSelected) {
              statusLabel = 'Đang chọn';
            } else if (isOwnerOngoing) {
              statusLabel = 'Đang diễn ra';
            } else if (slot.status === 'AVAILABLE') {
              statusLabel = slot.isPeak ? 'Trống · Cao điểm' : 'Trống';
            } else if (slot.status === 'BOOKED') {
              const sub = role === 'OWNER' && slot.dispatchSubStatus ? ` · ${DISPATCH_SUB_LABEL[slot.dispatchSubStatus]}` : '';
              statusLabel = `Đã đặt${sub}`;
            } else {
              statusLabel = 'Quá giờ';
            }

            const priceLabel =
              isSelected || slot.status === 'AVAILABLE' || isOwnerOngoing
                ? formatMoney(slot.price)
                : '—';

            return (
              <button
                key={h}
                ref={(el) => {
                  if (el) slotBtnRefs.current.set(h, el);
                  else slotBtnRefs.current.delete(h);
                }}
                type="button"
                className={`court-slot-card ${visualClass}`}
                aria-pressed={isSelected}
                aria-disabled={isDisabledForRole || undefined}
                aria-label={`${activeCourt.courtName}, ${slot.label}, ${statusLabel}, ${formatMoney(slot.price)}`}
                data-status={isSelected ? 'selected' : isOwnerOngoing ? 'ongoing' : slot.status.toLowerCase()}
                onClick={() => handleClick(activeCourt, slot)}
                onKeyDown={(e) => handleSlotKeyDown(e, idx)}
              >
                <div className="court-slot-time">
                  {pad2(h)}:00 - {pad2(h + 1)}:00
                </div>
                <div className="court-slot-bottom">
                  <span className="court-slot-status">{statusLabel}</span>
                  <span className="court-slot-price">{priceLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {selectionPanel}
    </div>
  );
}
