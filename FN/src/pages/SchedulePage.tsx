import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { scheduleApi } from '../api/services';
import type { PriceRuleDto, ScheduleDto } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert, EmptyState, Loading, useToast } from '../components/Feedback';
import { SlotGrid, slotKey, type SelectedSlot } from '../components/SlotGrid';
import { Button, DatePicker, MoneyText, useLiveToday } from '../components/ui';
import { BOOKING_WINDOW_DAYS, addDays, clampIsoDate, formatDate, hourRange } from '../utils/format';

const REFRESH_INTERVAL_MS = 30_000;

export function SchedulePage() {
  const { user } = useAuth();
  const toast = useToast();
  const showToast = toast.show;
  const [searchParams] = useSearchParams();
  const courtQuery = searchParams.get('q') ?? '';
  // Hôm nay/thời hạn đặt luôn trượt theo thời gian thực, kể cả khi trang mở qua nửa đêm.
  const today = useLiveToday();
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS);

  const [date, setDate] = useState(() => clampIsoDate(searchParams.get('date') ?? today, today, maxDate));
  const requestedPeriod = searchParams.get('period');
  const periodFilter = requestedPeriod === 'morning' || requestedPeriod === 'afternoon' || requestedPeriod === 'evening'
    ? requestedPeriod
    : 'all';
  const [activeCourtId, setActiveCourtId] = useState<number>(1);
  const [schedule, setSchedule] = useState<ScheduleDto | null>(null);
  const [priceRules, setPriceRules] = useState<PriceRuleDto[]>([]);
  const showPriceBoard = searchParams.get('pricing') === '1';
  const [selected, setSelected] = useState<SelectedSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const selectedRef = useRef<SelectedSlot[]>([]);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const [s, rules] = await Promise.all([
          scheduleApi.schedule(date),
          scheduleApi.priceRules(),
        ]);
        setSchedule(s);
        setPriceRules(rules);
        if (!silent) {
          setSelected([]);
        } else {
          // Cập nhật ngầm: giữ các khung giờ đã chọn còn trống, bỏ khung giờ vừa bị người khác đặt.
          const prev = selectedRef.current;
          const pruned = prev.flatMap((sel) => {
            const slot = s.courts
              .find((c) => c.courtId === sel.courtId)
              ?.slots.find((x) => x.hour === sel.hour);
            return slot?.status === 'AVAILABLE' ? [{ ...sel, price: slot.price }] : [];
          });
          if (pruned.length !== prev.length) {
            showToast('Lịch vừa cập nhật: một số khung giờ đã chọn không còn trống nên đã được bỏ chọn.', 'warning');
          }
          selectedRef.current = pruned;
          setSelected(pruned);
        }

        if (!silent) {
          const q = courtQuery.trim().toLowerCase();
          if (q && s.courts.length > 0) {
            const matched = s.courts.find((c) => c.courtName.toLowerCase().includes(q));
            if (matched) setActiveCourtId(matched.courtId);
          }
        }
      } catch (err) {
        if (!silent) setError(err instanceof ApiError ? err.message : 'Không tải được lịch sân.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [date, courtQuery, showToast],
  );

  useEffect(() => { void load(); }, [load]);

  // Thời gian thực: tự làm mới lịch mỗi 30 giây và khi quay lại tab/cửa sổ.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load({ silent: true });
    };
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') void load({ silent: true });
    }, REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [load]);

  const handleDateChange = (next: string) => setDate(clampIsoDate(next, today, maxDate));

  const toggleSlot = (slot: SelectedSlot) => {
    const k = slotKey(slot.courtId, slot.hour);
    setSelected((prev) =>
      prev.some((x) => slotKey(x.courtId, x.hour) === k)
        ? prev.filter((x) => slotKey(x.courtId, x.hour) !== k)
        : [...prev, slot]
    );
  };

  const totalSelected = selected.reduce((sum, s) => sum + s.price, 0);

  // Gom theo sân + sắp xếp theo giờ để thanh tóm tắt dễ quét, thay vì liệt kê
  // lặp tên sân cho từng khung giờ theo thứ tự bấm chọn.
  const selectedGrouped = [...selected]
    .sort((a, b) => a.courtId - b.courtId || a.hour - b.hour)
    .reduce<{ courtId: number; courtName: string; slots: SelectedSlot[] }[]>((groups, slot) => {
      const group = groups.find((g) => g.courtId === slot.courtId);
      if (group) group.slots.push(slot);
      else groups.push({ courtId: slot.courtId, courtName: slot.courtName, slots: [slot] });
      return groups;
    }, []);

  const selectionPanel = (
    <aside className="booking-selection-card" aria-label="Chi tiết khung giờ đã chọn">
      <div className="booking-selection-heading">
        <div>
          <h2>Chi tiết đặt sân</h2>
          <span>{formatDate(schedule?.date ?? date)}</span>
        </div>
        {selected.length > 0 && (
          <button type="button" className="booking-clear-link" onClick={() => setSelected([])}>
            Xóa hết
          </button>
        )}
      </div>

      <div className="booking-selection-list" aria-live="polite">
        {selectedGrouped.length === 0 ? (
          <div className="booking-selection-empty">Chọn khung giờ còn trống để xem chi tiết tại đây.</div>
        ) : selectedGrouped.map((group) => (
          <section className="booking-court-group" key={group.courtId}>
            <div className="booking-court-group-head">
              <strong>{group.courtName}</strong>
              <MoneyText value={group.slots.reduce((sum, slot) => sum + slot.price, 0)} />
            </div>
            <div className="booking-slot-chips">
              {group.slots.map((slot) => (
                <button
                  type="button"
                  className="booking-slot-chip"
                  key={slotKey(slot.courtId, slot.hour)}
                  onClick={() => toggleSlot(slot)}
                  aria-label={`Bỏ chọn ${slot.courtName} ${hourRange(slot.hour, slot.hour + 1)}`}
                  title="Bấm để bỏ chọn khung giờ"
                >
                  {hourRange(slot.hour, slot.hour + 1)} <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="booking-selection-totals">
        <div><span>Số sân đã chọn</span><strong>{selectedGrouped.length} sân</strong></div>
        <div><span>Tổng thời lượng</span><strong>{selected.length} giờ</strong></div>
        <div className="booking-grand-total"><span>Tạm tính</span><strong><MoneyText value={totalSelected} /></strong></div>
      </div>
      <Button
        className="booking-submit-button"
        disabled={selected.length === 0}
        onClick={() => toast.show('Chức năng Đặt sân trực tuyến (UC-04) do Nhóm trưởng (A) tích hợp từ dữ liệu SlotGrid này.', 'info')}
      >
        Đặt sân{selected.length > 0 ? ` (${selected.length}h)` : ''}
      </Button>
      <p className="booking-selection-note">Bấm vào khung giờ đã chọn để bỏ chọn.</p>
    </aside>
  );

  const dateControl = (
    <div className="date-toolbar date-toolbar-inline">
      <DatePicker value={date} onChange={handleDateChange} min={today} max={maxDate} label="Ngày chơi" />
    </div>
  );

  return (
    <div className="stack">
      {error && <Alert tone="error" title="Lỗi tải lịch">{error}</Alert>}

      {/* Thanh bảng giá theo khung giờ & hạng thẻ (UC-03) */}
      {priceRules.length > 0 && (
        <section className="price-board-bar" aria-label="Bảng giá thuê sân cầu lông">
          <div className="price-board-summary">
            <div className="price-board-badge-group">
              <span className="badge badge-info">Bảng giá niêm yết</span>
              <span className="price-board-tier-note">
                Đang áp dụng giá:{' '}
                <strong>
                  {schedule?.tier === 'PRO' ? 'Hội viên PRO' : 'Khách Thường'}
                </strong>
              </span>
            </div>
            <div className="price-board-pills">
              {priceRules.map((rule) => (
                <span
                  key={rule.id}
                  className={`price-rule-pill ${rule.isPeak ? 'is-peak' : 'is-regular'}`}
                >
                  <strong>{rule.name}</strong> ({rule.startHour}:00–{rule.endHour}:00):{' '}
                  <MoneyText
                    value={schedule?.tier === 'PRO' ? rule.proPrice : rule.regularPrice}
                  />
                  /giờ
                </span>
              ))}
            </div>
          </div>

          {showPriceBoard && (
            <div className="price-board-table-wrap">
              <table className="table price-compare-table">
                <thead>
                  <tr>
                    <th>Khung giờ áp dụng</th>
                    <th>Khung thời gian</th>
                    <th style={{ textAlign: 'right' }}>Giá gói Thường</th>
                    <th style={{ textAlign: 'right' }}>Giá Gói Pro</th>
                    <th style={{ textAlign: 'right' }}>Tiết kiệm</th>
                  </tr>
                </thead>
                <tbody>
                  {priceRules.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>{' '}
                        {r.isPeak && <span className="badge badge-warning">Cao điểm</span>}
                      </td>
                      <td>
                        {String(r.startHour).padStart(2, '0')}:00 –{' '}
                        {String(r.endHour).padStart(2, '0')}:00
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <MoneyText value={r.regularPrice} />/giờ
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--color-primary)', fontWeight: 700 }}>
                        <MoneyText value={r.proPrice} />/giờ
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--color-info)', fontWeight: 600 }}>
                        -<MoneyText value={r.regularPrice - r.proPrice} />/giờ
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {loading && !schedule ? (
        <Loading text="Đang tải lịch sân..." />
      ) : !schedule || schedule.courts.length === 0 ? (
        <EmptyState title="Chưa có dữ liệu sân" description="Vui lòng thử lại sau." />
      ) : (
        <div style={{ opacity: loading ? 0.65 : 1, transition: 'opacity 0.15s ease' }}>
          <SlotGrid
            date={schedule.date}
            openHour={schedule.openHour}
            closeHour={schedule.closeHour}
            courts={schedule.courts}
            tier={schedule.tier}
            role={user?.role ?? 'CUSTOMER'}
            selected={selected}
            activeCourtId={activeCourtId}
            onSelectCourt={setActiveCourtId}
            selectionPanel={selectionPanel}
            dateControl={dateControl}
            onToggle={toggleSlot}
            onRejected={(code, msg) => toast.show(`${msg} (${code})`, 'warning')}
            periodFilter={periodFilter}
          />
        </div>
      )}

    </div>
  );
}
