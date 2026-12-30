import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { CourtScheduleDto, DispatchSubStatus, Role, SlotDto, Tier } from '../../lib/types';
import { SRS_ERRORS } from '../../lib/errors';
import { formatMoney, formatMoneyCompact, pad2 } from '../../lib/format';
import styles from './SlotGrid.module.css';

export interface SelectedSlot {
  courtId: number;
  courtName: string;
  date: string;
  hour: number;
  price: number;
  isPeak?: boolean;
  isOngoing?: boolean;
}

export const slotKey = (courtId: number, hour: number) => `${courtId}-${hour}`;

const DISPATCH_SUB_LABEL: Record<DispatchSubStatus, string> = {
  WAITING_CHECKIN: 'Chờ nhận',
  CHECKED_IN: 'Đã nhận',
  UNPAID: 'Thiếu tiền',
  COMPLETED: 'Xong',
};

/**
 * Kiểm tra quy tắc đặt xen kẽ 1 giờ cho Gói Thường (BR-006, E-SportHub-003):
 * trên cùng một sân trong cùng một ngày, nếu chọn hai khung giờ cách nhau đúng 1 tiếng (vd 18h và 20h bỏ trống 19h) thì chặn.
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

/** Khung xương chờ tải lưới 14 hàng (giữ nguyên chiều cao ma trận, aria-busy="true"). */
export function SlotGridSkeleton({ rows = 14 }: { rows?: number }) {
  return (
    <div className={styles.skeletonCard} role="status" aria-live="polite" aria-busy="true" aria-label="Đang tải lưới lịch sân">
      {Array.from({ length: rows }, (_, idx) => (
        <div key={idx} className={styles.skeletonRow}>
          <div className={styles.skeletonTime} />
          {Array.from({ length: 6 }, (__, cIdx) => (
            <div key={cIdx} className={styles.skeletonCell} />
          ))}
        </div>
      ))}
    </div>
  );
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
  /** Callback khi Chủ sân bấm vào ô Đỏ (Đã đặt) để mở bảng chi tiết hạng mục bên phải (UC-09..13). */
  onSelectBookedSlot?: (court: CourtScheduleDto, slot: SlotDto) => void;
  /** Mã hạng mục đang được Chủ sân soi ở cột phải để tô viền focus trên lưới. */
  inspectedItemId?: string | null;
  onRejected?: (code: string, message: string) => void;
  /** Sân được đánh dấu nhẹ khi khách chuyển từ Trang chủ sang (?q=Sân 1). */
  activeCourtId?: number | null;
  onSelectCourt?: (courtId: number) => void;
  selectionPanel?: ReactNode;
  dateControl?: ReactNode;
  /** Dòng tóm tắt góc trái trên đầu bảng ma trận. */
  metaSummary?: ReactNode;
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
  inspectedItemId,
  onRejected,
  activeCourtId,
  selectionPanel,
  metaSummary,
  periodFilter = 'all',
}: SlotGridProps) {
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  if (courts.length === 0) return null;

  const hours: number[] = [];
  for (let h = openHour; h < closeHour; h++) hours.push(h);
  const visibleHours = hours.filter((hour) => {
    if (periodFilter === 'morning') return hour < 12;
    if (periodFilter === 'afternoon') return hour >= 12 && hour < 17;
    if (periodFilter === 'evening') return hour >= 17;
    return true;
  });

  const selectedSet = new Set(selected.map((s) => slotKey(s.courtId, s.hour)));
  const isOwner = role === 'OWNER';

  const handleClick = (court: CourtScheduleDto, slot: SlotDto) => {
    const canOwnerBookOngoing = isOwner && slot.status === 'PAST' && !!slot.isOngoing;

    if (slot.status === 'PAST' && !canOwnerBookOngoing) {
      onRejected?.('E-SportHub-001', SRS_ERRORS['E-SportHub-001']);
      return;
    }

    if (slot.status === 'BOOKED') {
      if (isOwner) {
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
      isPeak: slot.isPeak,
      isOngoing: canOwnerBookOngoing,
    };

    const isSelected = selectedSet.has(slotKey(court.courtId, slot.hour));
    if (!isOwner && tier === 'FREE') {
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

  /** Điều hướng 2 chiều giữa các ô giờ bằng 4 phím mũi tên (file 05 mục 6). */
  const handleCellKeyDown = (e: KeyboardEvent<HTMLButtonElement>, rowIdx: number, colIdx: number) => {
    let nextRow = rowIdx;
    let nextCol = colIdx;

    if (e.key === 'ArrowRight') nextCol = Math.min(courts.length - 1, colIdx + 1);
    else if (e.key === 'ArrowLeft') nextCol = Math.max(0, colIdx - 1);
    else if (e.key === 'ArrowDown') nextRow = Math.min(visibleHours.length - 1, rowIdx + 1);
    else if (e.key === 'ArrowUp') nextRow = Math.max(0, rowIdx - 1);
    else return;

    if (nextRow !== rowIdx || nextCol !== colIdx) {
      e.preventDefault();
      const targetCourt = courts[nextCol];
      const targetHour = visibleHours[nextRow];
      if (targetCourt && targetHour !== undefined) {
        cellRefs.current.get(slotKey(targetCourt.courtId, targetHour))?.focus();
      }
    }
  };

  return (
    <>
      <div className={styles.matrixCard}>
        <div className={styles.matrixMeta}>
          <p className={styles.matrixSummary}>
            {metaSummary ??
              (isOwner
                ? 'Bấm ô Trống / Đang diễn ra để đặt quầy · Bấm ô Đã đặt để xử lý'
                : `${pad2(courts.length)} sân · ${visibleHours.length} khung giờ (${pad2(openHour)}:00 – ${pad2(closeHour)}:00)`)}
          </p>

          {isOwner ? (
            <div className={styles.legendRow} aria-label="Chú giải trạng thái điều phối">
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchFree}`} aria-hidden="true" />
                <span>Trống / Đang diễn ra</span>
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchBooked}`} aria-hidden="true" />
                <span>Đã nhận</span>
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchBookedStrong}`} aria-hidden="true" />
                <span>Chờ nhận</span>
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchUnpaid}`} aria-hidden="true" />
                <span>Thiếu tiền</span>
              </span>
            </div>
          ) : (
            <div className={styles.legendRow} aria-label="Chú giải 04 màu trạng thái ô giờ">
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchFree}`} aria-hidden="true" />
                <span>Trống</span>
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchSelected}`} aria-hidden="true" />
                <span>Đang chọn</span>
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchBooked}`} aria-hidden="true" />
                <span>Đã đặt</span>
              </span>
              <span className={styles.legendItem}>
                <i className={`${styles.swatch} ${styles.swatchPast}`} aria-hidden="true" />
                <span>Quá giờ</span>
              </span>
            </div>
          )}
        </div>

        <p className={styles.mobileHint}>Vuốt ngang các cột sân · Cột giờ cố định trái →</p>

        <div className={styles.scrollArea}>
          <div
            className={`${styles.gridTable} ${isOwner ? styles.gridTableOwner : ''}`}
            role="grid"
            aria-label={isOwner ? 'Ma trận điều phối 6 sân cầu lông' : 'Ma trận lịch đặt 6 sân cầu lông'}
          >
            <div className={styles.cornerCell} role="columnheader">
              {isOwner ? 'Giờ' : 'Khung giờ'}
            </div>
            {courts.map((court) => (
              <div
                key={court.courtId}
                role="columnheader"
                className={`${styles.courtHeader} ${activeCourtId === court.courtId ? styles.courtHeaderHighlighted : ''}`}
              >
                {court.courtName}
              </div>
            ))}

            {visibleHours.map((hour, rowIdx) => {
              const firstSlot = courts[0]?.slots.find((s) => s.hour === hour);
              const isRowPeak = firstSlot?.isPeak ?? (hour >= 17 && hour < 21);
              const isRowAllPast = courts.every((c) => {
                const s = c.slots.find((x) => x.hour === hour);
                return s?.status === 'PAST' && !s.isOngoing;
              });

              return (
                <div key={hour} style={{ display: 'contents' }} role="row">
                  <div className={styles.timeCell} role="rowheader">
                    <span className={`${styles.timeLabel} ${isRowAllPast ? styles.timeLabelPast : ''}`}>
                      {isOwner ? `${pad2(hour)}:00–${pad2(hour + 1)}` : `${pad2(hour)}:00 – ${pad2(hour + 1)}:00`}
                    </span>
                    {isRowPeak && <span className={styles.peakTag}>Cao điểm</span>}
                  </div>

                  {courts.map((court, colIdx) => {
                    const slot = court.slots.find((s) => s.hour === hour);
                    if (!slot) {
                      return <div key={court.courtId} role="gridcell" />;
                    }

                    const key = slotKey(court.courtId, hour);
                    const isSelected = selectedSet.has(key);
                    const isOwnerOngoing = isOwner && slot.status === 'PAST' && !!slot.isOngoing;
                    const isDisabled =
                      (slot.status === 'PAST' && !isOwnerOngoing) ||
                      (slot.status === 'BOOKED' && !isOwner);

                    const booking = slot.ownerBooking;
                    const subStatus = slot.dispatchSubStatus;
                    const isInspected = Boolean(isOwner && inspectedItemId && booking?.itemId === inspectedItemId);

                    let cellClass = styles.slotBtn;
                    let ariaStatus = 'Trống';

                    if (isSelected) {
                      cellClass += ` ${styles.slotSelected}`;
                      ariaStatus = 'Đang chọn';
                    } else if (isOwnerOngoing) {
                      cellClass += ` ${styles.slotOngoing}`;
                      ariaStatus = 'Đang diễn ra, đặt tại quầy 1 giờ';
                    } else if (slot.status === 'AVAILABLE') {
                      cellClass += ` ${styles.slotFree}`;
                      ariaStatus = slot.isPeak ? 'Trống, Cao điểm' : 'Trống';
                    } else if (slot.status === 'BOOKED') {
                      cellClass += ` ${styles.slotBooked}`;
                      if (isOwner) {
                        cellClass += ` ${styles.slotBookedInteractive}`;
                        if (subStatus === 'WAITING_CHECKIN') cellClass += ` ${styles.slotBookedWaiting}`;
                        else if (subStatus === 'UNPAID') cellClass += ` ${styles.slotBookedUnpaid}`;
                        else if (subStatus === 'COMPLETED') cellClass += ` ${styles.slotBookedCompleted}`;
                        if (isInspected) cellClass += ` ${styles.slotBookedInspected}`;
                        const subText =
                          subStatus === 'UNPAID' && booking
                            ? `Thiếu ${formatMoneyCompact(booking.remainingAmount)}`
                            : subStatus
                              ? DISPATCH_SUB_LABEL[subStatus]
                              : 'Đã đặt';
                        ariaStatus = booking ? `Mã ${booking.checkInCode}, ${subText}` : `Đã đặt, ${subText}`;
                      } else {
                        ariaStatus = 'Đã đặt';
                      }
                    } else {
                      cellClass += ` ${styles.slotPast}`;
                      ariaStatus = 'Quá giờ';
                    }

                    const ariaPrice =
                      slot.status === 'AVAILABLE' || isSelected || isOwnerOngoing
                        ? `, ${formatMoney(slot.price)}`
                        : '';

                    return (
                      <button
                        key={court.courtId}
                        ref={(el) => {
                          if (el) cellRefs.current.set(key, el);
                          else cellRefs.current.delete(key);
                        }}
                        type="button"
                        role="gridcell"
                        className={cellClass}
                        aria-pressed={slot.status !== 'BOOKED' ? isSelected : isInspected}
                        aria-disabled={isDisabled || undefined}
                        aria-label={`${court.courtName}, ${pad2(hour)}:00 đến ${pad2(hour + 1)}:00, ${ariaStatus}${ariaPrice}`}
                        data-status={isSelected ? 'selected' : isOwnerOngoing ? 'ongoing' : slot.status.toLowerCase()}
                        onClick={() => handleClick(court, slot)}
                        onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colIdx)}
                      >
                        {isSelected ? (
                          <span className={styles.slotPrimaryLine}>
                            ● Đang chọn{slot.price > 0 ? ` · ${formatMoneyCompact(slot.price)}` : ''}
                          </span>
                        ) : isOwnerOngoing ? (
                          <>
                            <span className={styles.slotCodeLine}>Đang diễn ra</span>
                            <span className={styles.slotOngoingSub}>Đặt quầy 1h</span>
                          </>
                        ) : slot.status === 'AVAILABLE' ? (
                          isOwner ? (
                            <span className={styles.slotPrimaryLine}>
                              {slot.price > 0 ? formatMoneyCompact(slot.price) : 'Trống'}
                            </span>
                          ) : (
                            <span className={styles.slotPrimaryLine}>
                              <span className={styles.priceFull}>{formatMoney(slot.price)}</span>
                              <span className={styles.priceCompact}>{formatMoneyCompact(slot.price)}</span>
                            </span>
                          )
                        ) : slot.status === 'BOOKED' ? (
                          isOwner && booking ? (
                            subStatus === 'COMPLETED' ? (
                              <span className={styles.slotSubLine}>#{booking.checkInCode} · Xong</span>
                            ) : (
                              <>
                                <span className={styles.slotCodeLine}>#{booking.checkInCode}</span>
                                <span className={styles.slotSubLine}>
                                  {subStatus === 'UNPAID'
                                    ? `Thiếu ${formatMoneyCompact(booking.remainingAmount)}`
                                    : subStatus
                                      ? DISPATCH_SUB_LABEL[subStatus]
                                      : 'Đã đặt'}
                                </span>
                              </>
                            )
                          ) : (
                            <span className={styles.slotPrimaryLine}>Đã đặt</span>
                          )
                        ) : (
                          <span className={styles.slotPrimaryLine}>Quá giờ</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {selectionPanel}
    </>
  );
}
