import { useEffect, useState } from 'react';
import type { CourtScheduleDto, SlotDto, Tier } from '../api/types';
import { formatMoney, pad2 } from '../utils/format';
import { getCourtSubtitle } from './CourtArena3D';

export interface SelectedSlot {
  courtId: number;
  courtName: string;
  date: string;
  hour: number;
  price: number;
}

export const slotKey = (courtId: number, hour: number) => `${courtId}-${hour}`;

/**
 * Kiểm tra quy tắc đặt xen kẽ 1 giờ cho gói Thường (E-SportHub-003):
 * trên cùng một sân trong cùng một ngày, nếu chọn hai khung giờ cách nhau đúng 1 tiếng (vd 8h và 10h mà bỏ trống 9h) thì báo lỗi.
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
  selected: SelectedSlot[];
  onToggle: (slot: SelectedSlot) => void;
  onRejected?: (code: string, message: string) => void;
  activeCourtId?: number;
  onSelectCourt?: (courtId: number) => void;
  onBackTo3D?: () => void;
}

/**
 * Lưới đặt sân theo từng sân (Sân 1 – Sân 6) – Component dùng chung bàn giao cho UC-04.
 * Thể hiện trực quan các trạng thái màu:
 *  - Trống Giờ thường: xanh mint nhạt
 *  - Trống Giờ cao điểm: vàng ấm nhạt
 *  - Đang chọn (SELECTED): xanh ngọc đậm
 *  - Đã đặt / Đang giữ (BOOKED / HELD): hồng đỏ nhạt
 *  - Đã qua giờ (PAST): xám nhạt
 */
export function SlotGrid({
  date,
  openHour,
  closeHour,
  courts,
  tier,
  selected,
  onToggle,
  onRejected,
  activeCourtId,
  onSelectCourt,
  onBackTo3D,
}: SlotGridProps) {
  const [internalCourtId, setInternalCourtId] = useState<number>(() => courts[0]?.courtId ?? 1);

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

  const selectedSet = new Set(selected.map((s) => slotKey(s.courtId, s.hour)));

  const handleSelectCourt = (courtId: number) => {
    if (onSelectCourt) onSelectCourt(courtId);
    else setInternalCourtId(courtId);
  };

  const handleClick = (court: CourtScheduleDto, slot: SlotDto) => {
    if (slot.status === 'PAST') {
      onRejected?.('E-SportHub-001', 'Không thể chọn khung giờ đã qua.');
      return;
    }
    if (slot.status !== 'AVAILABLE') {
      onRejected?.('E-SportHub-002', 'Khung giờ này đã được giữ hoặc đã có người đặt.');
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
    if (!isSelected && tier === 'REGULAR') {
      const next = [...selected, item];
      if (hasAlternateHourGap(next, court.courtId)) {
        onRejected?.('E-SportHub-003', 'Gói Thường không được đặt xen kẽ 1 giờ trống trên cùng một sân. Nâng cấp Pro để đặt linh hoạt!');
        return;
      }
    }

    onToggle(item);
  };

  const availableCount = activeCourt.slots.filter((s) => s.status === 'AVAILABLE').length;
  const regularSlot = activeCourt.slots.find((s) => !s.isPeak);
  const peakSlots = activeCourt.slots.filter((s) => s.isPeak);
  const regularK = regularSlot ? Math.round(regularSlot.price / 1000) : 80;
  const peakK = peakSlots[0] ? Math.round(peakSlots[0].price / 1000) : 120;
  const peakStart = peakSlots[0]?.hour ?? 17;
  const peakEnd = peakSlots.length > 0 ? peakSlots[peakSlots.length - 1].hour + 1 : 22;

  return (
    <div className="court-grid-shell">
      {/* Thanh trên: Quay lại + Các nút Sân 1 .. Sân 6 */}
      {(onBackTo3D || courts.length > 1) && (
        <div className="court-topbar">
          {onBackTo3D ? (
            <button type="button" className="back-3d-btn" onClick={onBackTo3D}>
              <span aria-hidden>←</span>
              <span>Quay lại</span>
            </button>
          ) : <div />}

          {courts.length > 1 && (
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
          )}
        </div>
      )}

      {/* Khung chính: Lưới đặt sân — Sân X */}
      <div className="court-booking-card">
        <div className="court-booking-head">
          <div className="court-booking-title-group">
            <div className="court-num-badge" aria-hidden>{activeCourt.courtId}</div>
            <div>
              <h2 className="court-booking-title">Lưới đặt sân — {activeCourt.courtName}</h2>
              <div className="court-booking-sub">{getCourtSubtitle(activeCourt.courtId)}</div>
            </div>
          </div>

          <div className="court-booking-pills">
            <span className="court-date-pill">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>{date}</span>
            </span>

            <span className="court-avail-pill">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15 14" />
              </svg>
              <span>Còn {availableCount}/{hours.length} giờ trống</span>
            </span>
          </div>
        </div>

        {/* Thanh chú thích trạng thái */}
        <div className="court-legend-box" aria-label="Chú thích trạng thái">
          <span className="c-legend-item">
            <i className="c-swatch c-swatch-regular" />
            <span>Trống (Giờ thường · {regularK}k)</span>
          </span>
          <span className="c-legend-item">
            <i className="c-swatch c-swatch-peak" />
            <span>Trống (Cao điểm {peakStart}h–{peakEnd}h · {peakK}k)</span>
          </span>
          <span className="c-legend-item">
            <i className="c-swatch c-swatch-selected" />
            <span>Đang chọn</span>
          </span>
          <span className="c-legend-item">
            <i className="c-swatch c-swatch-booked" />
            <span>Đã đặt</span>
          </span>
          <span className="c-legend-item">
            <i className="c-swatch c-swatch-past" />
            <span>Đã qua giờ</span>
          </span>
        </div>

        {/* Lưới 4 cột x 4 hàng (16 khung giờ) */}
        <div className="court-slot-grid">
          {hours.map((h) => {
            const slot = activeCourt.slots.find((s) => s.hour === h);
            if (!slot) return null;

            const isSelected = selectedSet.has(slotKey(activeCourt.courtId, slot.hour));
            const visualClass = isSelected
              ? 'is-selected'
              : slot.status === 'AVAILABLE'
                ? slot.isPeak
                  ? 'is-available-peak'
                  : 'is-available-regular'
                : slot.status === 'HELD' || slot.status === 'BOOKED'
                  ? 'is-booked'
                  : 'is-past';

            const statusLabel = isSelected
              ? 'Đang chọn'
              : slot.status === 'AVAILABLE'
                ? slot.isPeak
                  ? 'Trống · Cao điểm'
                  : 'Trống · Thường'
                : slot.status === 'HELD'
                  ? 'Đang giữ'
                  : slot.status === 'BOOKED'
                    ? 'Đã đặt'
                    : 'Đã qua giờ';

            const priceLabel =
              isSelected || slot.status === 'AVAILABLE'
                ? `${slot.price.toLocaleString('vi-VN')}đ`
                : '—';

            return (
              <button
                key={h}
                type="button"
                className={`court-slot-card ${visualClass}`}
                aria-pressed={isSelected}
                aria-label={`${activeCourt.courtName} ${slot.label} ${statusLabel} ${formatMoney(slot.price)}`}
                data-status={isSelected ? 'selected' : slot.status.toLowerCase()}
                onClick={() => handleClick(activeCourt, slot)}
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
    </div>
  );
}
