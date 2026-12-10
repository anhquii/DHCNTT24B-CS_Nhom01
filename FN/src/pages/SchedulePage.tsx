import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { scheduleApi } from '../api/services';
import type { PriceRuleDto, ScheduleDto, Tier } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { CourtArena3D } from '../components/CourtArena3D';
import { Alert, EmptyState, Loading, useToast } from '../components/Feedback';
import { SlotGrid, slotKey, type SelectedSlot } from '../components/SlotGrid';
import { Button, DatePicker, MoneyText, StatusBadge, Table, useLiveToday, type Column } from '../components/ui';
import { BOOKING_WINDOW_DAYS, addDays, clampIsoDate, formatDate, hourRange } from '../utils/format';

const REFRESH_INTERVAL_MS = 30_000;

export function SchedulePage() {
  const { user } = useAuth();
  const toast = useToast();
  const showToast = toast.show;
  const [searchParams] = useSearchParams();
  // Hôm nay/thời hạn đặt luôn trượt theo thời gian thực, kể cả khi trang mở qua nửa đêm.
  const today = useLiveToday();
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS);

  const [date, setDate] = useState(today);
  const [viewMode, setViewMode] = useState<'grid' | '3d'>('grid');
  const [activeCourtId, setActiveCourtId] = useState<number>(1);
  const [tierPreview, setTierPreview] = useState<Tier | undefined>(undefined);
  const [schedule, setSchedule] = useState<ScheduleDto | null>(null);
  const [rules, setRules] = useState<PriceRuleDto[]>([]);
  const [selected, setSelected] = useState<SelectedSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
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
        const [s, r] = await Promise.all([
          scheduleApi.schedule(date, tierPreview),
          scheduleApi.priceRules(),
        ]);
        setSchedule(s);
        setRules(r);
        setLastUpdated(new Date());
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
          const q = (searchParams.get('q') ?? '').trim().toLowerCase();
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
    [date, tierPreview, searchParams, showToast],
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

  const priceColumns: Column<PriceRuleDto>[] = [
    { key: 'name', header: 'Khung giá', render: (r) => <strong>{r.name}</strong> },
    { key: 'hours', header: 'Giờ áp dụng', render: (r) => hourRange(r.startHour, r.endHour) },
    { key: 'regular', header: 'Giá Thường', align: 'right', render: (r) => <MoneyText value={r.regularPrice} /> },
    { key: 'pro', header: 'Giá Pro (-20%)', align: 'right', render: (r) => <MoneyText value={r.proPrice} className="money-pro" /> },
  ];

  return (
    <div className="stack">
      {/* Thanh điều khiển: mỗi nhóm một nhãn riêng — ngày chơi và chế độ xem giá
          là hai lựa chọn độc lập, không nhồi chung một hàng với badge trạng thái
          và nút làm mới. Hàng meta ở dưới chỉ chứa trạng thái tải lịch. */}
      <div className="card schedule-toolbar">
        <div className="schedule-toolbar-main">
          <div className="toolbar-field">
            <span className="toolbar-label">Ngày chơi</span>
            <DatePicker value={date} onChange={handleDateChange} min={today} max={maxDate} />
          </div>

          <div className="toolbar-field toolbar-field-tier">
            <span className="toolbar-label">Giá áp dụng</span>
            <div className="tabs schedule-tier-tabs" role="group" aria-label="Giá áp dụng">
              <button
                type="button"
                className={`tab${!tierPreview ? ' tab-active' : ''}`}
                aria-pressed={!tierPreview}
                aria-label="Giá theo tài khoản"
                onClick={() => setTierPreview(undefined)}
              >
                Theo tài khoản
              </button>
              <button
                type="button"
                className={`tab${tierPreview === 'REGULAR' ? ' tab-active' : ''}`}
                aria-pressed={tierPreview === 'REGULAR'}
                aria-label="Giá Thường"
                onClick={() => setTierPreview('REGULAR')}
              >
                Thường
              </button>
              <button
                type="button"
                className={`tab${tierPreview === 'PRO' ? ' tab-active' : ''}`}
                aria-pressed={tierPreview === 'PRO'}
                aria-label="Giá Pro (-20%)"
                onClick={() => setTierPreview('PRO')}
              >
                Pro −20%
              </button>
            </div>
            <span className="hint toolbar-field-hint" aria-live="polite">
              {!tierPreview ? (
                <>
                  Đang áp dụng theo hạng thẻ của bạn
                  <StatusBadge status={schedule?.tier ?? user?.tier ?? 'REGULAR'} />
                </>
              ) : tierPreview === 'PRO' ? (
                'Đang xem trước giá Pro (−20%)'
              ) : (
                'Đang xem trước giá Thường'
              )}
            </span>
          </div>
        </div>

        <div className="schedule-toolbar-meta">
          <span className="toolbar-updated" aria-live="polite">
            <span className="toolbar-updated-dot" aria-hidden="true" />
            {lastUpdated
              ? `Cập nhật ${lastUpdated.toLocaleTimeString('vi-VN')} · Tự làm mới mỗi 30 giây`
              : 'Đang tải lịch…'}
          </span>
          <Button variant="ghost" className="toolbar-refresh" aria-label="Làm mới lịch sân" onClick={() => void load()}>
            <span aria-hidden="true">↻</span> Làm mới
          </Button>
        </div>
      </div>

      {error && <Alert tone="error" title="Lỗi tải lịch">{error}</Alert>}

      {loading ? (
        <Loading text="Đang tải lịch sân..." />
      ) : !schedule || schedule.courts.length === 0 ? (
        <EmptyState title="Chưa có dữ liệu sân" description="Vui lòng thử lại sau." />
      ) : viewMode === '3d' ? (
        <CourtArena3D
          date={schedule.date}
          courts={schedule.courts}
          activeCourtId={activeCourtId}
          selected={selected}
          onSelectCourt={(courtId) => {
            setActiveCourtId(courtId);
            setViewMode('grid');
          }}
        />
      ) : (
        <SlotGrid
          date={schedule.date}
          openHour={schedule.openHour}
          closeHour={schedule.closeHour}
          courts={schedule.courts}
          tier={schedule.tier}
          selected={selected}
          activeCourtId={activeCourtId}
          onSelectCourt={setActiveCourtId}
          onBackTo3D={() => setViewMode('3d')}
          onToggle={toggleSlot}
          onRejected={(code, msg) => toast.show(`${msg} (${code})`, 'warning')}
        />
      )}

      {/* Tóm tắt các ô đang chọn – điểm tích hợp cho UC-04 (nhóm trưởng A).
          Dính ở đáy khi cuộn để Tạm tính / Bỏ chọn hết / Đặt sân luôn bấm được. */}
      {selected.length > 0 && (
        <div className="card selection-bar" role="region" aria-label="Tóm tắt khung giờ đã chọn">
          <div className="selection-summary">
            <div className="selection-head">
              <strong>Đã chọn {selected.length} khung giờ</strong>
              <span className="muted small">
                {selectedGrouped.length} sân · {formatDate(schedule?.date ?? date)}
              </span>
            </div>
            <div className="chips">
              {selectedGrouped.map((group) => (
                <div key={group.courtId} className="chip-group">
                  <span className="chip-group-label">{group.courtName}</span>
                  {group.slots.map((s) => (
                    <button
                      key={slotKey(s.courtId, s.hour)}
                      type="button"
                      className="chip"
                      onClick={() => toggleSlot(s)}
                      title="Bấm để bỏ chọn khung giờ này"
                      aria-label={`Bỏ chọn ${s.courtName} ${hourRange(s.hour, s.hour + 1)}`}
                    >
                      <span>{hourRange(s.hour, s.hour + 1)}</span>
                      <span className="chip-remove" aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <p className="selection-hint muted small">Bấm vào một khung giờ để bỏ chọn riêng lẻ.</p>
          </div>

          {/* Lưới 2 cột × 2 hàng: hàng trên là nhãn "Tạm tính:" và số tiền,
              hàng dưới đặt "Bỏ chọn hết" ngay dưới nhãn, "Đặt sân" ngay dưới số tiền. */}
          <div className="selection-actions">
            <span className="selection-total-label">Tạm tính:</span>
            <span className="money-lg selection-total-value" aria-live="polite"><MoneyText value={totalSelected} /></span>
            <Button variant="ghost" className="selection-clear-btn" onClick={() => setSelected([])}>
              Bỏ chọn hết
            </Button>
            <Button
              className="selection-continue-btn"
              onClick={() =>
                toast.show('Chức năng Đặt sân trực tuyến (UC-04) do Nhóm trưởng (A) tích hợp từ dữ liệu SlotGrid này.', 'info')
              }
            >
              Đặt sân
            </Button>
          </div>
        </div>
      )}

      {/* Bảng giá giờ thường / giờ cao điểm */}
      <div className="card">
        <div className="card-head">
          <h2>Bảng giá niêm yết</h2>
          {user?.tier !== 'PRO' && <Link to="/pro" className="btn btn-secondary">Mở Thẻ hội viên Pro giảm 20%</Link>}
        </div>
        <Table columns={priceColumns} rows={rules} rowKey={(r) => r.id} />
      </div>
    </div>
  );
}
