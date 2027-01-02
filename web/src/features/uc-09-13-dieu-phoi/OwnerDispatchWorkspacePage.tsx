import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowsClockwise, CaretLeft, CaretRight, QrCode } from '@phosphor-icons/react';
import { ApiError } from '../../lib/client';
import {
  addDays,
  currentTimeVn,
  formatDateLong,
  formatDateShort,
  formatMoney,
  formatMoneyCompact,
  formatTimeVn,
  hourRange,
  parseIsoInstant,
  todayVnIso,
} from '../../lib/format';
import type { CourtScheduleDto, ScheduleDto, SlotDto } from '../../lib/types';
import { Alert, EmptyState } from '../../shared/Feedback';
import { useToast } from '../../shared/toastContext';
import { CalendarPopover } from '../../shared/CalendarPopover';
import {
  SlotGrid,
  SlotGridSkeleton,
  slotKey,
  type SelectedSlot,
} from '../uc-03-lich-san/SlotGrid';
import { computeDepositTotal, groupSelectedByCourt } from '../uc-04-dat-san/onlineBookingApi';
import { CheckInModal } from './CheckInModal';
import {
  extractUniqueBookedItems,
  mapOwnerGridToSchedule,
  ownerDispatchApi,
  type DispatchCourtItemSummary,
  type WalkInReceiptDto,
} from './ownerDispatchApi';
import styles from './OwnerDispatchWorkspacePage.module.css';

const AUTO_REFRESH_MS = 10_000;

export function OwnerDispatchWorkspacePage() {
  const toast = useToast();
  const showToast = toast.show;
  const [searchParams, setSearchParams] = useSearchParams();

  const [today, setToday] = useState(() => todayVnIso());
  const [serverClock, setServerClock] = useState(() => currentTimeVn());
  const [date, setDate] = useState(() => searchParams.get('date') ?? today);

  const [schedule, setSchedule] = useState<ScheduleDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Chế độ 1: chọn ô Trống / Đang diễn ra để Đặt tại quầy (UC-10)
  const [selectedSlots, setSelectedSlots] = useState<SelectedSlot[]>([]);
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPayFull, setWalkInPayFull] = useState(true);
  const [creatingWalkIn, setCreatingWalkIn] = useState(false);
  const [lastWalkInReceipt, setLastWalkInReceipt] = useState<WalkInReceiptDto | null>(null);

  // Chế độ 2: bấm ô Đỏ để xử lý hạng mục đã đặt (UC-11, 12, 13)
  const [inspectedItemId, setInspectedItemId] = useState<string | null>(() => searchParams.get('item'));
  const [settling, setSettling] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Hộp thoại Check-in mã 6 số / QR (UC-11)
  const [checkInModalCode, setCheckInModalCode] = useState<string | null>(null);

  const cancelDialogRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const [grid, pricing] = await Promise.all([
          ownerDispatchApi.getSchedule(date),
          ownerDispatchApi.getPricing(),
        ]);
        const mapped = mapOwnerGridToSchedule(grid, pricing, Date.now());
        setSchedule(mapped);
        setServerClock(currentTimeVn());
        setToday(todayVnIso());

        if (silent) {
          // Bỏ các ô đang chọn nếu vừa bị đặt
          setSelectedSlots((prev) =>
            prev.filter((sel) => {
              const slot = mapped.courts
                .find((c) => c.courtId === sel.courtId)
                ?.slots.find((s) => s.hour === sel.hour);
              return slot && (slot.status === 'AVAILABLE' || (slot.status === 'PAST' && slot.isOngoing));
            }),
          );
        }
      } catch (err) {
        if (!silent) {
          setError(err instanceof ApiError ? `${err.message} (${err.code})` : 'Không tải được lịch điều phối sân.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [date],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Đồng bộ chu kỳ quét 10 giây của Hosted Service (NFR-007)
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load({ silent: true });
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const bookedItems = useMemo(
    () => (schedule ? extractUniqueBookedItems(schedule, Date.now()) : []),
    [schedule],
  );

  const inspectedItem: DispatchCourtItemSummary | null = useMemo(() => {
    if (!inspectedItemId) return null;
    return bookedItems.find((i) => i.itemId === inspectedItemId) ?? null;
  }, [bookedItems, inspectedItemId]);

  const courtNameById = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of schedule?.courts ?? []) m.set(c.courtId, c.courtName);
    return m;
  }, [schedule]);

  const changeDate = (nextDate: string) => {
    setDate(nextDate);
    setSelectedSlots([]);
    setInspectedItemId(null);
    setLastWalkInReceipt(null);
    if (searchParams.has('item') || searchParams.has('date')) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleToggleSlot = (slot: SelectedSlot) => {
    setInspectedItemId(null);
    setLastWalkInReceipt(null);
    const k = slotKey(slot.courtId, slot.hour);
    setSelectedSlots((prev) =>
      prev.some((s) => slotKey(s.courtId, s.hour) === k)
        ? prev.filter((s) => slotKey(s.courtId, s.hour) !== k)
        : [...prev, slot],
    );
  };

  const handleSelectBookedSlot = (_court: CourtScheduleDto, slot: SlotDto) => {
    if (!slot.ownerBooking) return;
    setSelectedSlots([]);
    setLastWalkInReceipt(null);
    setInspectedItemId(slot.ownerBooking.itemId);
  };

  const walkInGroups = useMemo(() => groupSelectedByCourt(selectedSlots), [selectedSlots]);
  const walkInTotal = useMemo(() => walkInGroups.reduce((s, g) => s + g.subtotal, 0), [walkInGroups]);
  const walkInDeposit = useMemo(() => computeDepositTotal(walkInGroups), [walkInGroups]);
  const walkInHasNonContiguous = walkInGroups.some((g) => !g.isContiguous);
  const walkInIncludesOngoing = selectedSlots.some((s) => s.isOngoing);

  const handleCreateWalkIn = async (e: FormEvent) => {
    e.preventDefault();
    if (walkInGroups.length === 0 || walkInHasNonContiguous) return;
    setCreatingWalkIn(true);
    try {
      const res = await ownerDispatchApi.createWalkIn({
        walkInName: walkInName.trim() || null,
        walkInPhone: walkInPhone.trim() || null,
        playDate: date,
        items: walkInGroups.map((g) => ({ courtId: g.courtId, slotHours: g.hours })),
        payInFull: walkInPayFull,
      });
      setLastWalkInReceipt(res);
      setSelectedSlots([]);
      setWalkInName('');
      setWalkInPhone('');
      const tierNote = res.appliedTier === 'PRO' ? ' (áp giá Hội viên Pro)' : '';
      showToast(`Đã tạo đơn tại quầy · Mã ${res.checkInCode}${tierNote}.`, 'success');
      await load({ silent: true });
    } catch (err) {
      showToast(err instanceof ApiError ? `${err.message} (${err.code})` : 'Tạo đơn tại quầy thất bại.', 'error');
      if (err instanceof ApiError && err.code === 'E-SportHub-002') {
        void load({ silent: true });
      }
    } finally {
      setCreatingWalkIn(false);
    }
  };

  const handleSettleItem = async (item: DispatchCourtItemSummary) => {
    setSettling(true);
    try {
      const res = await ownerDispatchApi.settleItem(item.itemId);
      const closedNote = res.itemStatus === 'COMPLETED' ? ' · Ca chơi đã tự động đóng hoàn tất' : '';
      showToast(`Đã thu ${formatMoney(res.collectedAmount)}${closedNote}.`, 'success');
      await load({ silent: true });
    } catch (err) {
      showToast(err instanceof ApiError ? `${err.message} (${err.code})` : 'Thu tiền thất bại.', 'error');
    } finally {
      setSettling(false);
    }
  };

  const handleConfirmOwnerCancel = async () => {
    if (!inspectedItem) return;
    setCancelling(true);
    try {
      const res = await ownerDispatchApi.cancelItem(inspectedItem.itemId);
      setCancelConfirmOpen(false);
      setInspectedItemId(null);
      showToast(
        res.refundedAmount > 0
          ? `Đã hủy sân và ghi nhận hoàn ${formatMoney(res.refundedAmount)} cho khách.`
          : 'Đã hủy hạng mục sân và giải phóng khung giờ.',
        'success',
      );
      await load({ silent: true });
    } catch (err) {
      setCancelConfirmOpen(false);
      showToast(err instanceof ApiError ? `${err.message} (${err.code})` : 'Hủy sân thất bại.', 'error');
      void load({ silent: true });
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    if (!cancelConfirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCancelConfirmOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    cancelDialogRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [cancelConfirmOpen]);

  const prevDate = addDays(date, -1);
  const nextDate = addDays(date, 1);
  const nowMs = Date.now();

  // Cờ điều khiển cho hạng mục đang chọn bên phải (D-02, BR-009, FR-013)
  const itemStartMs = inspectedItem ? parseIsoInstant(inspectedItem.startTime).getTime() : 0;
  const itemEndMs = inspectedItem ? parseIsoInstant(inspectedItem.endTime).getTime() : 0;
  const canOwnerCancel = Boolean(
    inspectedItem &&
      (inspectedItem.itemStatus === 'CONFIRMED' || inspectedItem.itemStatus === 'CHECKED_IN') &&
      nowMs < itemStartMs,
  );
  const inCheckInWindow = Boolean(
    inspectedItem &&
      inspectedItem.itemStatus === 'CONFIRMED' &&
      nowMs >= itemStartMs - 15 * 60_000 &&
      nowMs <= itemStartMs + 15 * 60_000,
  );
  const tooEarlyCheckIn = Boolean(
    inspectedItem && inspectedItem.itemStatus === 'CONFIRMED' && nowMs < itemStartMs - 15 * 60_000,
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1 className={styles.heading}>Điều phối sân</h1>
          <p className={styles.subtitle}>
            {formatDateLong(date)} · Giờ máy chủ {serverClock} · Tự động quét quá hạn mỗi 10 giây
          </p>
        </div>

        <div className={styles.dateActions}>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={`Ngày trước, ${formatDateShort(prevDate)}`}
            title={`Ngày trước: ${formatDateShort(prevDate)}`}
            onClick={() => changeDate(prevDate)}
          >
            <CaretLeft size={16} weight="bold" aria-hidden="true" />
          </button>

          <CalendarPopover
            value={date}
            today={today}
            label={date === today ? `Hôm nay · ${formatDateShort(date)}` : formatDateShort(date)}
            ariaLabel="Chọn ngày điều phối"
            triggerClassName={styles.currentDateChip}
            onChange={changeDate}
          />

          <button
            type="button"
            className={styles.iconBtn}
            aria-label={`Ngày sau, ${formatDateShort(nextDate)}`}
            title={`Ngày sau: ${formatDateShort(nextDate)}`}
            onClick={() => changeDate(nextDate)}
          >
            <CaretRight size={16} weight="bold" aria-hidden="true" />
          </button>

          <button
            type="button"
            className={styles.refreshBtn}
            aria-label="Làm mới lịch sân"
            title="Làm mới lịch sân"
            onClick={() => void load()}
          >
            <ArrowsClockwise size={16} weight="bold" aria-hidden="true" />
          </button>

          <button
            type="button"
            className={styles.checkInBtn}
            aria-label="Check-in bằng mã 6 số hoặc QR"
            title="Check-in mã / QR"
            onClick={() => setCheckInModalCode('')}
          >
            <QrCode size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </header>

      {error && <Alert tone="error">{error}</Alert>}

      <div className={styles.workspace}>
        {loading && !schedule ? (
          <SlotGridSkeleton rows={14} />
        ) : !schedule || schedule.courts.length === 0 ? (
          <EmptyState title="Chưa có dữ liệu lịch điều phối" description="Vui lòng thử làm mới lại." />
        ) : (
          <SlotGrid
            date={schedule.date}
            openHour={schedule.openHour}
            closeHour={schedule.closeHour}
            courts={schedule.courts}
            tier="FREE"
            role="OWNER"
            selected={selectedSlots}
            inspectedItemId={inspectedItem?.itemId ?? null}
            onToggle={handleToggleSlot}
            onSelectBookedSlot={handleSelectBookedSlot}
            onRejected={(code, msg) => showToast(`${msg} (${code})`, 'warning')}
          />
        )}

        <aside className={styles.sidePanel} aria-label="Bảng tác vụ điều phối theo ngữ cảnh">
          {selectedSlots.length > 0 ? (
            <form className={styles.page} onSubmit={handleCreateWalkIn}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}>Đặt sân tại quầy</h2>
                <span className={styles.badgeOk}>{walkInGroups.length} sân</span>
              </div>

              <p className={styles.walkInSelectionLine}>
                {walkInGroups
                  .map((g) => `${g.courtName} · ${hourRange(g.hours[0], g.hours[g.hours.length - 1] + 1)}`)
                  .join(', ')}
                {walkInIncludesOngoing ? ' (gồm khung giờ đang diễn ra)' : ''}
              </p>

              {walkInHasNonContiguous && (
                <p className={styles.walkInWarnLine}>
                  Các khung giờ trên cùng một sân phải liền kề liên tiếp nhau.
                </p>
              )}

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="walkin-phone">
                  Số điện thoại khách (tùy chọn)
                </label>
                <input
                  id="walkin-phone"
                  type="tel"
                  className={styles.fieldInput}
                  placeholder="0988 777 666"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                />
                <span className={styles.fieldHint}>
                  Số khớp hội viên Gói Pro còn hạn sẽ tự động áp đơn giá Pro khi tạo đơn.
                </span>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel} htmlFor="walkin-name">
                  Tên khách vãng lai (tùy chọn)
                </label>
                <input
                  id="walkin-name"
                  type="text"
                  className={styles.fieldInput}
                  placeholder="Ví dụ: Lê Hoàng Nam"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                />
              </div>

              <div className={styles.payToggleRow} role="radiogroup" aria-label="Mức thu tại quầy">
                <button
                  type="button"
                  role="radio"
                  aria-checked={walkInPayFull}
                  className={`${styles.payToggleBtn} ${walkInPayFull ? styles.payToggleBtnActive : ''}`}
                  onClick={() => setWalkInPayFull(true)}
                >
                  {walkInPayFull ? '●' : '○'} Thu đủ 100% ({formatMoneyCompact(walkInTotal)})
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!walkInPayFull}
                  className={`${styles.payToggleBtn} ${!walkInPayFull ? styles.payToggleBtnActive : ''}`}
                  onClick={() => setWalkInPayFull(false)}
                >
                  {!walkInPayFull ? '●' : '○'} Thu cọc 20% ({formatMoneyCompact(walkInDeposit)})
                </button>
              </div>

              <button
                type="submit"
                className={styles.primaryActionBtn}
                disabled={creatingWalkIn || walkInHasNonContiguous}
                aria-busy={creatingWalkIn || undefined}
              >
                {creatingWalkIn
                  ? 'Đang tạo đơn...'
                  : walkInIncludesOngoing
                    ? 'Tạo đơn & nhận sân ngay'
                    : 'Tạo đơn tại quầy'}
              </button>

              <button
                type="button"
                className={styles.secondaryActionBtn}
                onClick={() => setSelectedSlots([])}
              >
                Bỏ chọn các ô
              </button>
            </form>
          ) : inspectedItem ? (
            <>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}>
                  {inspectedItem.courtName} · {formatTimeVn(inspectedItem.startTime)} –{' '}
                  {formatTimeVn(inspectedItem.endTime)}
                </h2>
                {inspectedItem.itemStatus === 'COMPLETED' ? (
                  <span className={styles.badgeMuted}>Hoàn tất</span>
                ) : inspectedItem.remainingAmount > 0 ? (
                  <span className={styles.badgeWarn}>Chưa thu đủ</span>
                ) : (
                  <span className={styles.badgeOk}>Đã thu đủ</span>
                )}
              </div>

              <div className={styles.metaBox}>
                <div className={styles.metaRow}>
                  <span className={styles.metaKey}>Mã nhận sân</span>
                  <span className={styles.metaVal}>{inspectedItem.checkInCode}</span>
                </div>
                <div className={styles.metaRow}>
                  <span className={styles.metaKey}>Khách hàng</span>
                  <span className={styles.metaVal}>{inspectedItem.customerName || 'Khách tại quầy'}</span>
                </div>
                <div className={styles.metaRow}>
                  <span className={styles.metaKey}>Trạng thái ca</span>
                  <span className={styles.metaVal}>
                    {inspectedItem.itemStatus === 'COMPLETED'
                      ? 'Đã hoàn tất'
                      : inspectedItem.itemStatus === 'CHECKED_IN'
                        ? nowMs >= itemEndMs
                          ? 'Đã nhận sân · Đã hết giờ'
                          : 'Đã nhận sân · Đang chơi'
                        : 'Chờ khách đến nhận sân'}
                  </span>
                </div>
                <div className={styles.metaRow}>
                  <span className={styles.metaKey}>Đã thanh toán</span>
                  <span className={styles.metaVal}>{formatMoney(inspectedItem.paidAmount)}</span>
                </div>
                <div className={styles.metaRow}>
                  <span className={styles.metaKey}>Còn phải thu</span>
                  <span
                    className={
                      inspectedItem.remainingAmount > 0 ? styles.metaValWarn : styles.metaVal
                    }
                  >
                    {formatMoney(inspectedItem.remainingAmount)}
                  </span>
                </div>
              </div>

              {/* Nút 1: Thu phần tiền còn lại (UC-12) */}
              {inspectedItem.itemStatus === 'CHECKED_IN' && inspectedItem.remainingAmount > 0 ? (
                <button
                  type="button"
                  className={styles.primaryActionBtn}
                  disabled={settling}
                  aria-busy={settling || undefined}
                  onClick={() => void handleSettleItem(inspectedItem)}
                >
                  {settling
                    ? 'Đang ghi nhận...'
                    : `Xác nhận đã thu ${formatMoney(inspectedItem.remainingAmount)}`}
                </button>
              ) : inspectedItem.remainingAmount === 0 ? (
                <button type="button" className={styles.lockedReasonBtn} disabled>
                  Đã thu đủ 100%
                </button>
              ) : (
                <button type="button" className={styles.lockedReasonBtn} disabled>
                  Check-in nhận sân trước khi thu phần còn lại
                </button>
              )}

              {/* Nút 2: Check-in nhận sân (UC-11) */}
              {inspectedItem.itemStatus === 'CONFIRMED' ? (
                inCheckInWindow ? (
                  <button
                    type="button"
                    className={styles.primaryActionBtn}
                    onClick={() => setCheckInModalCode(inspectedItem.checkInCode)}
                  >
                    Check-in nhận sân (Mã {inspectedItem.checkInCode})
                  </button>
                ) : (
                  <button type="button" className={styles.lockedReasonBtn} disabled>
                    {tooEarlyCheckIn
                      ? 'Chưa mở cửa sổ Check-in (trước giờ chơi 15 phút)'
                      : 'Đã quá cửa sổ Check-in (±15 phút)'}
                  </button>
                )
              ) : (
                <button type="button" className={styles.lockedReasonBtn} disabled>
                  Đã Check-in nhận sân
                </button>
              )}

              <div className={styles.divider} />

              {/* Nút 3: Chủ sân hủy hạng mục (UC-13, D-02: chỉ mở khi Now < StartTime) */}
              {canOwnerCancel ? (
                <button
                  type="button"
                  className={styles.dangerOutlineBtn}
                  onClick={() => setCancelConfirmOpen(true)}
                >
                  Hủy sân &amp; hoàn 100% tiền đã trả
                </button>
              ) : (
                <button type="button" className={styles.lockedReasonBtn} disabled>
                  {inspectedItem.itemStatus === 'COMPLETED'
                    ? 'Ca chơi đã hoàn tất'
                    : 'Không thể hủy khi ca đã bắt đầu'}
                </button>
              )}
            </>
          ) : (
            <>
              <h2 className={styles.panelTitle}>Tác vụ tại quầy</h2>
              <p className={styles.emptyText}>
                Bấm chọn một hoặc nhiều ô <strong>Trống / Đang diễn ra</strong> trên ma trận bên trái để lập đơn tại
                quầy, hoặc bấm vào ô <strong>Đã đặt</strong> để Check-in, thu tiền còn lại hay hủy sân.
              </p>

              {lastWalkInReceipt && (
                <div className={styles.walkInReceiptBox} role="status">
                  <strong>Đơn tại quầy vừa tạo · Mã {lastWalkInReceipt.checkInCode}</strong>
                  <span>
                    Gói áp dụng: {lastWalkInReceipt.appliedTier === 'PRO' ? 'Hội viên Pro' : 'Khách Thường'}
                  </span>
                  <span>
                    Đã thu: {formatMoney(lastWalkInReceipt.paidAmount)} · Còn lại:{' '}
                    {formatMoney(lastWalkInReceipt.remainingAmount)}
                  </span>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      <CheckInModal
        open={checkInModalCode !== null}
        initialCode={checkInModalCode ?? ''}
        courtNameById={courtNameById}
        onClose={() => setCheckInModalCode(null)}
        onCheckedIn={() => void load({ silent: true })}
      />

      {cancelConfirmOpen && inspectedItem && (
        <div
          className={styles.backdrop}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !cancelling) setCancelConfirmOpen(false);
          }}
        >
          <div
            ref={cancelDialogRef}
            className={styles.alertDialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="owner-cancel-title"
            aria-describedby="owner-cancel-desc"
            tabIndex={-1}
          >
            <h3 id="owner-cancel-title" className={styles.alertTitle}>
              Xác nhận hủy {inspectedItem.courtName} ({formatTimeVn(inspectedItem.startTime)} –{' '}
              {formatTimeVn(inspectedItem.endTime)})?
            </h3>

            <p id="owner-cancel-desc" className={styles.alertBody}>
              Khách được hoàn 100% số tiền đã trả cho sân này và các khung giờ sẽ mở trống trở lại. Nếu đơn còn sân
              khác, mã nhận sân {inspectedItem.checkInCode} vẫn giữ nguyên.
            </p>

            <div className={styles.refundPreviewBox}>
              <span className={styles.metaKey}>Số tiền hoàn cho khách</span>
              <strong>
                {formatMoney(inspectedItem.paidAmount)}
                {inspectedItem.paidAmount > 0 ? ' (100% đã trả)' : ''}
              </strong>
            </div>

            <div className={styles.alertBtns}>
              <button
                type="button"
                className={styles.keepBtn}
                disabled={cancelling}
                onClick={() => setCancelConfirmOpen(false)}
              >
                Giữ lại ca
              </button>
              <button
                type="button"
                className={styles.confirmCancelBtn}
                disabled={cancelling}
                aria-busy={cancelling || undefined}
                onClick={() => void handleConfirmOwnerCancel()}
              >
                {cancelling ? 'Đang hủy...' : 'Xác nhận hủy & hoàn tiền'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
