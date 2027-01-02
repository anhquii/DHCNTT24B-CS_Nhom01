import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../lib/client';
import { SRS_ERRORS } from '../../lib/errors';
import type { ScheduleDto } from '../../lib/types';
import { useAuth } from '../../auth/useAuth';
import { EmptyState } from '../../shared/Feedback';
import { useToast } from '../../shared/toastContext';
import { CalendarPopover } from '../../shared/CalendarPopover';
import {
  BOOKING_WINDOW_DAYS,
  addDays,
  clampIsoDate,
  currentTimeVn,
  formatDateLong,
  formatDateShort,
  formatDayMonth,
  formatMoney,
  pad2,
  todayVnIso,
} from '../../lib/format';
import { routes } from '../../app/routes';
import { scheduleApi } from '../uc-03-lich-san/scheduleApi';
import {
  SlotGrid,
  SlotGridSkeleton,
  hasAlternateHourGap,
  slotKey,
  type SelectedSlot,
} from '../uc-03-lich-san/SlotGrid';
import { BookingSummary } from './BookingSummary';
import {
  clearBookingDraft,
  groupSelectedByCourt,
  loadBookingDraft,
  onlineBookingApi,
  saveBookingDraft,
  type CourtSelectionGroup,
} from './onlineBookingApi';
import {
  BookingErrorBanner,
  BookingQrModal,
  BookingReceiptView,
  type ActionableBookingError,
} from '../uc-05-thanh-toan-qr/BookingPaymentModal';
import {
  bookingPaymentApi,
  type BookingQrDto,
  type BookingReceiptDto,
} from '../uc-05-thanh-toan-qr/bookingPaymentApi';
import styles from './BookingSchedulePage.module.css';

type PeriodKey = 'all' | 'morning' | 'afternoon' | 'evening';

const REFRESH_INTERVAL_MS = 30_000;

export function BookingSchedulePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const showToast = toast.show;
  const [searchParams] = useSearchParams();

  const [today, setToday] = useState(() => todayVnIso());
  const [nowClock, setNowClock] = useState(() => currentTimeVn());
  const tomorrow = addDays(today, 1);
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS);

  const restoredDraft = useMemo(() => loadBookingDraft(), []);

  const [date, setDate] = useState(() => {
    const fromUrl = searchParams.get('date');
    if (fromUrl) return clampIsoDate(fromUrl, today, maxDate);
    if (restoredDraft?.date) return clampIsoDate(restoredDraft.date, today, maxDate);
    return today;
  });

  const [period, setPeriod] = useState<PeriodKey>(() => {
    const raw = searchParams.get('period');
    return raw === 'morning' || raw === 'afternoon' || raw === 'evening' ? raw : 'all';
  });

  const [schedule, setSchedule] = useState<ScheduleDto | null>(null);
  const [selected, setSelected] = useState<SelectedSlot[]>(() =>
    restoredDraft && restoredDraft.date === date ? restoredDraft.slots : [],
  );
  const [payInFull, setPayInFull] = useState<boolean>(() => restoredDraft?.payInFull ?? false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [activeQr, setActiveQr] = useState<BookingQrDto | null>(null);
  const [receipt, setReceipt] = useState<{
    data: BookingReceiptDto;
    playDate: string;
    groups: CourtSelectionGroup[];
    payInFull: boolean;
  } | null>(null);
  const [actionError, setActionError] = useState<ActionableBookingError | null>(null);

  const selectedRef = useRef<SelectedSlot[]>(selected);
  useEffect(() => {
    selectedRef.current = selected;
    if (selected.length > 0) {
      saveBookingDraft({ date, payInFull, slots: selected });
    } else {
      clearBookingDraft();
    }
  }, [selected, date, payInFull]);

  useEffect(() => {
    const timer = setInterval(() => {
      setToday(todayVnIso());
      setNowClock(currentTimeVn());
    }, 15_000);
    return () => clearInterval(timer);
  }, []);

  const courtQuery = (searchParams.get('q') ?? '').trim().toLowerCase();
  const highlightedCourtId = useMemo(() => {
    if (!courtQuery || !schedule) return null;
    return schedule.courts.find((c) => c.courtName.toLowerCase().includes(courtQuery))?.courtId ?? null;
  }, [courtQuery, schedule]);

  const loadSchedule = useCallback(
    async (opts?: { silent?: boolean; pruneTaken?: boolean }) => {
      const silent = opts?.silent ?? false;
      const pruneTaken = opts?.pruneTaken ?? silent;
      if (!silent) setLoading(true);
      try {
        const s = await scheduleApi.schedule(date);
        setSchedule(s);
        if (pruneTaken) {
          const prev = selectedRef.current;
          const pruned = prev.flatMap((sel) => {
            if (sel.date !== s.date) return [];
            const slot = s.courts
              .find((c) => c.courtId === sel.courtId)
              ?.slots.find((x) => x.hour === sel.hour);
            return slot?.status === 'AVAILABLE'
              ? [{ ...sel, price: slot.price, isPeak: slot.isPeak }]
              : [];
          });
          if (pruned.length !== prev.length && silent) {
            showToast('Một số khung giờ vừa có người đặt trước nên đã được cập nhật lại.', 'warning');
          }
          selectedRef.current = pruned;
          setSelected(pruned);
        }
      } catch (err) {
        if (!silent) {
          setActionError({
            code: err instanceof ApiError ? err.code : 'NETWORK',
            status: err instanceof ApiError ? err.status : undefined,
            title: 'Không tải được lịch sân',
            description: err instanceof ApiError ? err.message : 'Vui lòng kiểm tra kết nối máy chủ.',
            actionLabel: 'Thử tải lại',
            primaryAction: true,
            onAction: () => {
              setActionError(null);
              void loadSchedule();
            },
          });
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [date, showToast],
  );

  useEffect(() => {
    void loadSchedule({ silent: false, pruneTaken: true });
  }, [loadSchedule]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadSchedule({ silent: true });
    };
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') void loadSchedule({ silent: true });
    }, REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [loadSchedule]);

  const handleDateChange = (nextIso: string) => {
    const clamped = clampIsoDate(nextIso, today, maxDate);
    if (clamped === date) return;
    setDate(clamped);
    setSelected([]);
    setActionError(null);
    setReceipt(null);
  };

  const toggleSlot = (slot: SelectedSlot) => {
    setActionError(null);
    const key = slotKey(slot.courtId, slot.hour);
    setSelected((prev) =>
      prev.some((x) => slotKey(x.courtId, x.hour) === key)
        ? prev.filter((x) => slotKey(x.courtId, x.hour) !== key)
        : [...prev, slot],
    );
  };

  const removeCourt = (courtId: number) => {
    setActionError(null);
    setSelected((prev) => prev.filter((s) => s.courtId !== courtId));
  };

  const clearAll = () => {
    setActionError(null);
    setSelected([]);
    clearBookingDraft();
  };

  const groups = useMemo(() => groupSelectedByCourt(selected), [selected]);

  /** Tìm sân kế tiếp chưa có trong đơn còn trống đúng dải giờ của sân đầu tiên đang chọn (FR-003). */
  const nextMatchingCourtSlots = useMemo<SelectedSlot[] | null>(() => {
    if (!schedule || groups.length === 0 || groups.length >= schedule.courts.length) return null;
    const templateHours = groups[0].hours;
    const usedCourts = new Set(groups.map((g) => g.courtId));
    for (const court of schedule.courts) {
      if (usedCourts.has(court.courtId)) continue;
      const candidate: SelectedSlot[] = [];
      let allFree = true;
      for (const h of templateHours) {
        const slot = court.slots.find((s) => s.hour === h);
        if (!slot || slot.status !== 'AVAILABLE') {
          allFree = false;
          break;
        }
        candidate.push({
          courtId: court.courtId,
          courtName: court.courtName,
          date: schedule.date,
          hour: slot.hour,
          price: slot.price,
          isPeak: slot.isPeak,
        });
      }
      if (allFree && candidate.length > 0) return candidate;
    }
    return null;
  }, [schedule, groups]);

  const handleAddMatchingCourt = () => {
    if (!nextMatchingCourtSlots) return;
    setActionError(null);
    setSelected((prev) => [...prev, ...nextMatchingCourtSlots]);
  };

  const buildPayloadItems = useCallback(
    () =>
      groupSelectedByCourt(selectedRef.current).map((g) => ({
        courtId: g.courtId,
        slotHours: g.hours,
      })),
    [],
  );

  const mapBookingApiError = useCallback(
    (err: unknown, retryOpenQr: () => void): ActionableBookingError => {
      if (err instanceof ApiError) {
        if (err.code === 'E-SportHub-020') {
          return {
            code: err.code,
            status: err.status,
            title: 'Bảng giá vừa được cập nhật',
            description:
              'Hệ thống vừa cập nhật bảng giá sau thời điểm bạn mở mã QR nên mã cũ đã hết hiệu lực. Giao dịch chưa thu tiền.',
            actionLabel: 'Tạo lại mã QR theo giá mới',
            primaryAction: true,
            onAction: () => {
              setActionError(null);
              void loadSchedule({ silent: true }).then(() => retryOpenQr());
            },
          };
        }
        if (err.code === 'E-SportHub-005' || err.code === 'E-SportHub-002') {
          return {
            code: err.code,
            status: err.status,
            title: 'Khung giờ vừa có người đặt trước',
            description: err.message,
            actionLabel: 'Tải lại lịch để chọn ô khác',
            onAction: () => {
              setActiveQr(null);
              setActionError(null);
              void loadSchedule({ silent: false, pruneTaken: true });
            },
          };
        }
        if (err.code === 'E-SportHub-003') {
          return {
            code: err.code,
            status: err.status,
            title: 'Không để trống lẻ 1 giờ trên cùng sân',
            description: err.message,
            actionLabel: 'Chọn liền kề hoặc xem Gói Pro',
            onAction: () => {
              setActionError(null);
              navigate(routes.proPlan);
            },
          };
        }
        if (err.code === 'E-SportHub-019') {
          return {
            code: err.code,
            status: err.status,
            title: 'Hệ thống đang tạm bảo trì',
            description:
              'Chủ sân đang cập nhật cấu hình ngoài giờ hoạt động nên tạm ngưng tạo đơn mới. Bạn vẫn xem được lịch và đơn cũ.',
            actionLabel: 'Xem Lịch đặt của tôi',
            onAction: () => {
              setActiveQr(null);
              setActionError(null);
              navigate(routes.myBookings);
            },
          };
        }
        if (err.code === 'E-SportHub-001') {
          return {
            code: err.code,
            status: err.status,
            title: 'Khung giờ vừa qua thời điểm hiện tại',
            description: err.message,
            actionLabel: 'Làm mới bảng lịch',
            onAction: () => {
              setActiveQr(null);
              setActionError(null);
              void loadSchedule({ silent: false, pruneTaken: true });
            },
          };
        }
        if (err.code === 'E-SportHub-022') {
          return {
            code: err.code,
            status: err.status,
            title: 'Ngày đặt vượt quá giới hạn 7 ngày',
            description: err.message,
            actionLabel: 'Quay về hôm nay',
            primaryAction: true,
            onAction: () => {
              setActiveQr(null);
              setActionError(null);
              setDate(today);
              setSelected([]);
              setReceipt(null);
            },
          };
        }
        return {
          code: err.code,
          status: err.status,
          title: 'Chưa thể hoàn tất đặt sân',
          description: err.message,
          actionLabel: 'Đã hiểu',
          onAction: () => setActionError(null),
        };
      }

      return {
        code: 'NETWORK',
        title: 'Mất kết nối tới máy chủ',
        description: 'Giao dịch chưa phát sinh thu tiền. Vui lòng kiểm tra kết nối rồi thử lại.',
        actionLabel: 'Thử lại',
        primaryAction: true,
        onAction: () => {
          setActionError(null);
          retryOpenQr();
        },
      };
    },
    [loadSchedule, navigate, today],
  );

  const handleOpenPaymentQr = useCallback(async () => {
    if (selectedRef.current.length === 0) return;

    if (!user) {
      saveBookingDraft({ date, payInFull, slots: selectedRef.current });
      navigate(`${routes.login}?redirect=${encodeURIComponent(routes.courts)}`);
      return;
    }

    if (user.role !== 'CUSTOMER') {
      showToast(`${SRS_ERRORS['E-SportHub-009']} (E-SportHub-009)`, 'warning');
      return;
    }

    const currentGroups = groupSelectedByCourt(selectedRef.current);
    if (currentGroups.some((g) => !g.isContiguous)) {
      setActionError({
        code: 'E-SportHub-004',
        status: 422,
        title: 'Khung giờ trên cùng sân phải liền kề',
        description: SRS_ERRORS['E-SportHub-004'],
        actionLabel: 'Chọn lại khung giờ liền kề',
        onAction: () => setActionError(null),
      });
      return;
    }

    setSubmitting(true);
    setActionError(null);
    try {
      const items = buildPayloadItems();
      // Bước 1 (UC-04): kiểm tra hợp lệ đơn đang chọn trước khi mở hộp thoại QR
      await onlineBookingApi.validate({ playDate: date, items });
      // Bước 2 (UC-05): sinh mã QR mô phỏng kèm QrReference, chưa khóa sân
      const qr = await bookingPaymentApi.createQr({ playDate: date, items, payInFull });
      setActiveQr(qr);
    } catch (err) {
      setActiveQr(null);
      setActionError(mapBookingApiError(err, () => void handleOpenPaymentQr()));
    } finally {
      setSubmitting(false);
    }
  }, [buildPayloadItems, date, mapBookingApiError, navigate, payInFull, showToast, user]);

  const handleCloseQrModal = () => {
    setActiveQr(null);
    showToast(`${SRS_ERRORS['E-SportHub-006']} (E-SportHub-006)`, 'info');
  };

  const handleConfirmQrPayment = async () => {
    if (!activeQr) return;
    setConfirming(true);
    try {
      const items = buildPayloadItems();
      const confirmedGroups = groupSelectedByCourt(selectedRef.current);
      const confirmed = await bookingPaymentApi.confirmQr(activeQr.qrReference, {
        playDate: date,
        items,
        payInFull,
      });
      setActiveQr(null);
      setSelected([]);
      clearBookingDraft();
      setActionError(null);
      setReceipt({
        data: confirmed,
        playDate: date,
        groups: confirmedGroups,
        payInFull,
      });
      void loadSchedule({ silent: true, pruneTaken: false });
    } catch (err) {
      setActiveQr(null);
      setActionError(mapBookingApiError(err, () => void handleOpenPaymentQr()));
    } finally {
      setConfirming(false);
    }
  };

  const handleSlotRejected = (code: string, message: string) => {
    if (code === 'E-SportHub-003') {
      setActionError({
        code,
        status: 422,
        title: 'Không để trống lẻ 1 giờ trên cùng sân',
        description: message,
        actionLabel: 'Chọn liền kề hoặc xem Gói Pro',
        onAction: () => {
          setActionError(null);
          navigate(routes.proPlan);
        },
      });
      return;
    }
    showToast(`${message} (${code})`, 'warning');
  };

  // Khi khách vừa xác nhận thanh toán thành công, hiển thị Biên nhận K02 Bước 2
  if (receipt) {
    return (
      <div className={styles.page}>
        <BookingReceiptView
          receipt={receipt.data}
          playDate={receipt.playDate}
          groups={receipt.groups}
          payInFull={receipt.payInFull}
          onViewMyBookings={() => navigate(routes.myBookings)}
          onBookAnother={() => {
            setReceipt(null);
            void loadSchedule({ silent: false, pruneTaken: false });
          }}
        />
      </div>
    );
  }

  const openH = schedule?.openHour ?? 8;
  const closeH = schedule?.closeHour ?? 22;
  const peakStart = schedule?.peakStartHour ?? 17;
  const peakEnd = schedule?.peakEndHour ?? 21;
  const normalPrice = schedule?.normalPrice ?? (schedule?.tier === 'PRO' ? 50_000 : 80_000);
  const peakPrice = schedule?.peakPrice ?? (schedule?.tier === 'PRO' ? 80_000 : 120_000);
  const isCustomDate = date !== today && date !== tomorrow;
  const totalHoursCount = closeH - openH;

  return (
    <div className={styles.page}>
      <header className={styles.toolbar}>
        <div className={styles.titleGroup}>
          <h1 className={styles.heading}>Lịch sân cầu lông</h1>
          <p className={styles.subtitle}>
            {formatDateLong(date)} · {pad2(openH)}:00–{pad2(peakStart)}:00
            {peakEnd < closeH ? ` & ${pad2(peakEnd)}:00–${pad2(closeH)}:00` : ''}: {formatMoney(normalPrice)}/giờ · Cao điểm{' '}
            {pad2(peakStart)}:00–{pad2(peakEnd)}:00: {formatMoney(peakPrice)}/giờ
          </p>
        </div>

        <div className={styles.controls}>
          <div className={styles.dateSegment} role="group" aria-label="Chọn ngày đặt sân">
            <button
              type="button"
              className={`${styles.dateBtn} ${date === today ? styles.dateBtnActive : ''}`}
              onClick={() => handleDateChange(today)}
            >
              Hôm nay · {formatDayMonth(today)}
            </button>
            <button
              type="button"
              className={`${styles.dateBtn} ${date === tomorrow ? styles.dateBtnActive : ''}`}
              onClick={() => handleDateChange(tomorrow)}
            >
              Ngày mai · {formatDayMonth(tomorrow)}
            </button>
            <CalendarPopover
              value={date}
              today={today}
              min={today}
              max={maxDate}
              label={isCustomDate ? formatDateShort(date) : 'Chọn ngày'}
              ariaLabel="Chọn ngày đặt sân"
              align="right"
              triggerClassName={`${styles.datePickerLabel} ${isCustomDate ? styles.datePickerLabelActive : ''}`}
              onChange={handleDateChange}
            />
          </div>

          <div className={styles.periodSegment} role="tablist" aria-label="Lọc theo buổi">
            {(
              [
                { key: 'all', label: `Cả ngày (${totalHoursCount}h)` },
                { key: 'morning', label: 'Sáng' },
                { key: 'afternoon', label: 'Chiều' },
                { key: 'evening', label: 'Tối' },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={period === item.key}
                className={`${styles.periodBtn} ${period === item.key ? styles.periodBtnActive : ''}`}
                onClick={() => setPeriod(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {actionError && <BookingErrorBanner error={actionError} />}

      <div className={styles.workspace}>
        {loading && !schedule ? (
          <SlotGridSkeleton rows={14} />
        ) : !schedule || schedule.courts.length === 0 ? (
          <EmptyState title="Chưa có dữ liệu sân" description="Vui lòng thử lại sau." />
        ) : (
          <SlotGrid
            date={schedule.date}
            openHour={schedule.openHour}
            closeHour={schedule.closeHour}
            courts={schedule.courts}
            tier={schedule.tier}
            role={user?.role ?? 'CUSTOMER'}
            selected={selected}
            activeCourtId={highlightedCourtId}
            periodFilter={period}
            metaSummary={`${pad2(schedule.courts.length)} sân · ${totalHoursCount} khung giờ (${pad2(openH)}:00 – ${pad2(closeH)}:00) · Hiện tại ${nowClock}`}
            onToggle={(slot) => {
              // Kiểm tra lại quy tắc xen kẽ nếu khách đã chọn trước nhiều ô
              const exists = selected.some((x) => slotKey(x.courtId, x.hour) === slotKey(slot.courtId, slot.hour));
              const next = exists
                ? selected.filter((x) => slotKey(x.courtId, x.hour) !== slotKey(slot.courtId, slot.hour))
                : [...selected, slot];
              if ((user?.role ?? 'CUSTOMER') === 'CUSTOMER' && schedule.tier === 'FREE' && hasAlternateHourGap(next, slot.courtId)) {
                handleSlotRejected('E-SportHub-003', SRS_ERRORS['E-SportHub-003']);
                return;
              }
              toggleSlot(slot);
            }}
            onRejected={handleSlotRejected}
          />
        )}

        <BookingSummary
          courts={schedule?.courts ?? []}
          selected={selected}
          payInFull={payInFull}
          submitting={submitting}
          onChangePayInFull={setPayInFull}
          onRemoveCourt={removeCourt}
          onClearAll={clearAll}
          onAddMatchingCourt={handleAddMatchingCourt}
          canAddMatchingCourt={Boolean(nextMatchingCourtSlots)}
          onContinue={() => void handleOpenPaymentQr()}
        />
      </div>

      <BookingQrModal
        open={Boolean(activeQr)}
        qr={activeQr}
        playDate={date}
        groups={groups}
        payInFull={payInFull}
        confirming={confirming}
        onClose={handleCloseQrModal}
        onConfirm={() => void handleConfirmQrPayment()}
      />
    </div>
  );
}
