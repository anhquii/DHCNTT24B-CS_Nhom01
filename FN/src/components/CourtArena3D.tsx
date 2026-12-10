import type { CourtScheduleDto } from '../api/types';
import type { SelectedSlot } from './SlotGrid';

export const COURT_META: Record<number, { row: string; pos: string; mat: string }> = {
  1: { row: 'Dãy A', pos: 'Đầu dãy', mat: 'Thảm PVC Victor Pro' },
  2: { row: 'Dãy A', pos: 'Trung tâm', mat: 'Thảm PVC Victor Pro' },
  3: { row: 'Dãy A', pos: 'Cuối dãy', mat: 'Thảm PVC Victor Pro' },
  4: { row: 'Dãy B', pos: 'Đầu dãy', mat: 'Thảm PVC Victor Pro' },
  5: { row: 'Dãy B', pos: 'Trung tâm', mat: 'Thảm PVC Victor Pro' },
  6: { row: 'Dãy B', pos: 'Cuối dãy', mat: 'Thảm PVC Victor Pro' },
};

export function getCourtSubtitle(courtId: number): string {
  const m = COURT_META[courtId];
  return m ? `${m.row} · ${m.pos} · ${m.mat}` : 'Cụm sân tiêu chuẩn · Thảm PVC Victor Pro';
}

interface CourtArena3DProps {
  date: string;
  courts: CourtScheduleDto[];
  activeCourtId: number;
  selected: SelectedSlot[];
  onSelectCourt: (courtId: number) => void;
}

export function CourtArena3D({ date, courts, activeCourtId, selected, onSelectCourt }: CourtArena3DProps) {
  return (
    <div className="arena3d-wrapper">
      {/* Thanh chọn nhanh Sân 1 .. Sân 6 */}
      <div className="court-topbar">
        <div className="arena3d-title-pill">
          <span className="arena3d-dot" />
          <span>Sơ đồ 3D nhà thi đấu (6 sân) · Ngày {date}</span>
        </div>

        <div className="court-pills-bar" role="tablist" aria-label="Chọn nhanh sân cầu lông">
          {courts.map((c) => {
            const pickedCount = selected.filter((s) => s.courtId === c.courtId).length;
            const isActive = c.courtId === activeCourtId;
            return (
              <button
                key={c.courtId}
                type="button"
                className={`court-pill ${isActive ? 'active' : ''}`}
                onClick={() => onSelectCourt(c.courtId)}
              >
                <span>{c.courtName}</span>
                {pickedCount > 0 && <span className="court-pill-count">{pickedCount}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Không gian nhà thi đấu 3D 6 sân */}
      <div className="arena3d-stage">
        <div className="arena3d-header">
          <div>
            <h3>Nhà thi đấu Thời Gian Cầu Lông — Mô hình 3D 6 sân</h3>
            <p>Bấm trực tiếp vào một sân bất kỳ bên dưới để mở Lưới đặt sân theo khung giờ</p>
          </div>
          <div className="arena3d-legend">
            <span><i className="dot-avail" /> Còn nhiều giờ trống</span>
            <span><i className="dot-busy" /> Sắp kín lịch</span>
          </div>
        </div>

        <div className="arena3d-floor">
          {courts.map((court) => {
            const total = court.slots.length || 14;
            const avail = court.slots.filter((s) => s.status === 'AVAILABLE').length;
            const picked = selected.filter((s) => s.courtId === court.courtId).length;
            const meta = COURT_META[court.courtId];

            return (
              <button
                key={court.courtId}
                type="button"
                className={`court3d-tile ${court.courtId === activeCourtId ? 'is-active' : ''} ${avail <= 3 ? 'is-busy' : ''}`}
                onClick={() => onSelectCourt(court.courtId)}
              >
                <div className="court3d-surface">
                  {/* Vạch kẻ sân cầu lông chuẩn BWF */}
                  <div className="court3d-lines">
                    <div className="court3d-sideline-inner" />
                    <div className="court3d-service-top" />
                    <div className="court3d-service-bottom" />
                    <div className="court3d-center-top" />
                    <div className="court3d-center-bottom" />
                    <div className="court3d-net">
                      <span>NET</span>
                    </div>
                  </div>
                  <div className="court3d-number">{court.courtId}</div>
                </div>

                <div className="court3d-info">
                  <div>
                    <div className="court3d-name">{court.courtName}</div>
                    <div className="court3d-meta">{meta ? `${meta.row} · ${meta.pos}` : 'Thảm PVC Victor Pro'}</div>
                  </div>
                  <div className="court3d-badges">
                    {picked > 0 && <span className="court3d-picked">Đang chọn {picked}h</span>}
                    <span className={`court3d-avail ${avail === 0 ? 'full' : ''}`}>
                      {avail > 0 ? `Còn ${avail}/${total}h` : 'Kín lịch'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
