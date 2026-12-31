import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock } from '@phosphor-icons/react';
import type { CourtScheduleDto, DispatchSubStatus, Role, SlotDto, Tier } from '../../lib/types';
import { SRS_ERRORS } from '../../lib/errors';
import { formatMoney, pad2 } from '../../lib/format';
import { getCourtSubtitle } from '../../lib/courtMeta';
import { hasAlternateHourGap, slotKey, type SelectedSlot } from './slotUtils';

const DISPATCH_SUB_LABEL: Record<DispatchSubStatus, string> = {
  WAITING_CHECKIN: 'Chờ nhận',
  CHECKED_IN: 'Đã nhận',
  UNPAID: 'Chưa thu',
};

const COURT_IMAGES: Record<number, string> = {
  1: '/images/court-cluster.jpg',
  2: '/images/hero-court-banner.jpg',
  3: '/images/trangchu.png',
  4: '/images/hero-court-banner.jpg',
  5: '/images/court-cluster.jpg',
  6: '/images/trangchu.png',
};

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
    if (role === 'CUSTOMER' && tier === 'FREE') {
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
    else if (e.key === 'ArrowDown') nextIndex = Math.min(visibleHours.length - 1, index + 4);
    else if (e.key === 'ArrowUp') nextIndex = Math.max(0, index - 4);

    if (nextIndex !== null && nextIndex !== index) {
      e.preventDefault();
      const targetHour = visibleHours[nextIndex];
      slotBtnRefs.current.get(targetHour)?.focus();
    }
  };

  const availableCount = activeCourt.slots.filter((s) => visibleHours.includes(s.hour) && s.status === 'AVAILABLE').length;
  const minSlotPrice = activeCourt.slots.length > 0
    ? Math.min(...activeCourt.slots.map((s) => s.price))
    : tier === 'PRO'
      ? 50_000
      : 80_000;

  return (
    <div className="ed-slot-shell">
      {courts.length > 1 && (
        <div className="ed-court-topbar">
          <Link to="/" className="ed-back-pill">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Quay lại</span>
          </Link>
          <div className="ed-court-pills" role="tablist" aria-label="Chọn sân cầu lông">
            {courts.map((c) => {
              const isCurrent = c.courtId === activeCourt.courtId;
              const pickedCount = selected.filter((s) => s.courtId === c.courtId).length;
              return (
                <button
                  key={c.courtId}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  className={`ed-court-pill ${isCurrent ? 'is-active' : ''}`}
                  onClick={() => handleSelectCourt(c.courtId)}
                >
                  <span>{c.courtName}</span>
                  {pickedCount > 0 && <span className="ed-court-pill-count">{pickedCount}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className={`ed-schedule-workspace ${selectionPanel ? 'has-sidebar' : ''}`}>
        {/* Khung đặt sân chia 2 cột y hệt ảnh mẫu */}
        <div className="ed-split-booking-card">
          <div className="ed-split-court-visual">
            <img
              src={COURT_IMAGES[activeCourt.courtId] ?? '/images/court-cluster.jpg'}
              alt={activeCourt.courtName}
            />
            <div className="ed-sheet-left-scrim" aria-hidden="true" />
            <div className="ed-sheet-left-footer">
              <span className="ed-sheet-left-brand">
                {role === 'OWNER' ? 'Điều Phối' : 'Đặt Sân'}
              </span>
              <span className="ed-sheet-left-price">{formatMoney(minSlotPrice)}</span>
            </div>
          </div>

          <div className="ed-split-court-panel">
            <div className="ed-sheet-header">
              <div className="ed-sheet-title-row">
                <div className="ed-court-badge" aria-hidden="true">
                  {activeCourt.courtId}
                </div>
                <div>
                  <h2 className="ed-sheet-title">Lưới đặt sân – {activeCourt.courtName}</h2>
                  <div className="ed-sheet-subtitle">{getCourtSubtitle(activeCourt.courtId)}</div>
                </div>
              </div>
            </div>

            <div className="ed-sheet-controls">
              {dateControl}
              <span className="ed-avail-pill">
                <Clock size={15} aria-hidden="true" />
                <span>Còn {availableCount}/{visibleHours.length} giờ trống</span>
              </span>
            </div>

            {/* Đúng 04 màu trạng thái theo BR-007 & file 05 mục 3 (không dùng "Giữ") */}
            <div className="ed-legend-bar" aria-label="Chú thích trạng thái">
              <span className="ed-legend-item">
                <i className="ed-swatch is-free" aria-hidden="true" />
                <span>Trống</span>
              </span>
              <span className="ed-legend-item">
                <i className="ed-swatch is-selected" aria-hidden="true" />
                <span>Đang chọn</span>
              </span>
              <span className="ed-legend-item">
                <i className="ed-swatch is-booked" aria-hidden="true" />
                <span>Đã đặt</span>
              </span>
              <span className="ed-legend-item">
                <i className="ed-swatch is-past" aria-hidden="true" />
                <span>Quá giờ</span>
              </span>
            </div>

            <div className="ed-slot-grid-4">
              {visibleHours.map((h, idx) => {
                const slot = activeCourt.slots.find((s) => s.hour === h);
                if (!slot) return null;

                const isSelected = selectedSet.has(slotKey(activeCourt.courtId, slot.hour));
                const isOwnerOngoing = role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing;
                const isDisabledForRole =
                  (slot.status === 'PAST' && !isOwnerOngoing) ||
                  (slot.status === 'BOOKED' && role === 'CUSTOMER');

                const stateClass = isSelected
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
                  const sub =
                    role === 'OWNER' && slot.dispatchSubStatus
                      ? ` · ${DISPATCH_SUB_LABEL[slot.dispatchSubStatus]}`
                      : '';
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
                    className={`ed-slot-tile ${stateClass}`}
                    aria-pressed={isSelected}
                    aria-disabled={isDisabledForRole || undefined}
                    aria-label={`${activeCourt.courtName}, ${slot.label}, ${statusLabel}, ${formatMoney(slot.price)}`}
                    data-status={isSelected ? 'selected' : isOwnerOngoing ? 'ongoing' : slot.status.toLowerCase()}
                    onClick={() => handleClick(activeCourt, slot)}
                    onKeyDown={(e) => handleSlotKeyDown(e, idx)}
                  >
                    <span className="ed-slot-tile-time">
                      {pad2(h)}:00 - {pad2(h + 1)}:00
                    </span>
                    <span className="ed-slot-tile-status">{statusLabel}</span>
                    <span className="ed-slot-tile-price">{priceLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {selectionPanel}
      </div>
    </div>
  );
}
