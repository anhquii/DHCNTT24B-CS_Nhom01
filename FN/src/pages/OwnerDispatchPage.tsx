import { useCallback, useEffect, useState } from 'react';
import { scheduleApi } from '../api/services';
import type { ScheduleDto } from '../api/types';
import { Alert, Loading, useToast } from '../components/Feedback';
import { SlotGrid, type SelectedSlot } from '../components/SlotGrid';
import { DatePicker, useLiveToday } from '../components/ui';
import { BOOKING_WINDOW_DAYS, addDays, clampIsoDate } from '../utils/format';

/**
 * Màn Điều phối sân cho Chủ sân (UC-09 đến UC-13 — phần Nhóm trưởng A tích hợp).
 * Đã gắn sẵn SlotGrid (role="OWNER", layout="matrix") với dữ liệu lịch thật/mock để A nối thao tác quầy.
 */
export function OwnerDispatchPage() {
  const toast = useToast();
  const today = useLiveToday();
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS);
  const [date, setDate] = useState(today);
  const [schedule, setSchedule] = useState<ScheduleDto | null>(null);
  const [selected, setSelected] = useState<SelectedSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSchedule(await scheduleApi.schedule(date));
      setSelected([]);
    } catch {
      setError('Không tải được lịch điều phối sân.');
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSlot = (slot: SelectedSlot) => {
    setSelected((prev) =>
      prev.some((x) => x.courtId === slot.courtId && x.hour === slot.hour)
        ? prev.filter((x) => !(x.courtId === slot.courtId && x.hour === slot.hour))
        : [...prev, slot]
    );
  };

  return (
    <div className="stack">
      <div className="page-banner">
        <div>
          <span className="badge badge-info">Điều phối Chủ sân (OWNER) · UC-09 → UC-13</span>
          <h1>Điều phối sân trong ngày</h1>
          <p className="muted">
            Lưới 14 khung giờ theo từng sân dùng chung (hỗ trợ bấm ô đang diễn ra D-01 và ô Đỏ để Nhóm trưởng A gắn Check-in, đặt quầy, thu tiền).
          </p>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {loading || !schedule ? (
        <Loading text="Đang tải lịch điều phối..." />
      ) : (
        <SlotGrid
          date={schedule.date}
          openHour={schedule.openHour}
          closeHour={schedule.closeHour}
          courts={schedule.courts}
          tier="REGULAR"
          role="OWNER"
          selected={selected}
          dateControl={
            <DatePicker
              value={date}
              onChange={(next) => setDate(clampIsoDate(next, today, maxDate))}
              min={today}
              max={maxDate}
              label="Ngày điều phối"
            />
          }
          onToggle={toggleSlot}
          onSelectBookedSlot={(court, slot) =>
            toast.show(
              `${court.courtName} (${slot.label}): Thao tác Check-in / thu tiền / hủy (UC-11..13) do Nhóm trưởng (A) tích hợp.`,
              'info'
            )
          }
          onRejected={(code, msg) => toast.show(`${msg} (${code})`, 'warning')}
        />
      )}
    </div>
  );
}
