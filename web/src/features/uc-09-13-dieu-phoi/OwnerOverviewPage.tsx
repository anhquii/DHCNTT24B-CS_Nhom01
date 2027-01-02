import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck, Clock, CreditCard, SquaresFour } from '@phosphor-icons/react';
import { ApiError } from '../../lib/client';
import {
  formatDateLong,
  formatMoney,
  formatTimeVn,
  parseIsoInstant,
  todayVnIso,
} from '../../lib/format';
import type { ScheduleDto } from '../../lib/types';
import { routes } from '../../app/routes';
import { Alert, Loading } from '../../shared/Feedback';
import { CheckInModal } from './CheckInModal';
import {
  extractUniqueBookedItems,
  mapOwnerGridToSchedule,
  ownerDispatchApi,
  type DispatchCourtItemSummary,
} from './ownerDispatchApi';
import styles from './OwnerOverviewPage.module.css';

function greetingByHour(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      hour12: false,
    }).format(new Date()),
  );
  if (hour < 12) return 'Chào buổi sáng, Chủ sân';
  if (hour < 18) return 'Chào buổi chiều, Chủ sân';
  return 'Chào buổi tối, Chủ sân';
}

type SessionTagKind = 'URGENT' | 'UNPAID' | 'PLAYING' | 'WAITING';

interface ActionSessionRow {
  key: string;
  checkInCode: string;
  customerName: string;
  courtsLabel: string;
  tagKind: SessionTagKind;
  tagText: string;
  remainingAmount: number;
  firstItemId: string;
  priority: number;
  startMs: number;
}

export function OwnerOverviewPage() {
  const navigate = useNavigate();
  const [today] = useState(() => todayVnIso());
  const [schedule, setSchedule] = useState<ScheduleDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'all' | 'peak'>('all');
  const [checkInOpen, setCheckInOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [grid, pricing] = await Promise.all([
        ownerDispatchApi.getSchedule(today),
        ownerDispatchApi.getPricing(),
      ]);
      setSchedule(mapOwnerGridToSchedule(grid, pricing, Date.now()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được tổng quan lịch sân hôm nay.');
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 15_000);
    return () => clearInterval(interval);
  }, [load]);

  const courtNameById = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of schedule?.courts ?? []) m.set(c.courtId, c.courtName);
    return m;
  }, [schedule]);

  const metrics = useMemo(() => {
    const nowMs = Date.now();
    if (!schedule) {
      return {
        expiringSoon: [] as DispatchCourtItemSummary[],
        endedUnpaid: [] as DispatchCourtItemSummary[],
        endedUnpaidTotal: 0,
        waitingCount: 0,
        completedCount: 0,
        playingCount: 0,
        unpaidCount: 0,
        totalItems: 0,
        bookedHoursAll: 0,
        capacityAll: 84,
        bookedHoursPeak: 0,
        capacityPeak: 24,
        busiestRange: '17:00–20:00',
        perCourtHours: [] as { courtId: number; courtName: string; hours: number; maxHours: number; hasOngoing: boolean }[],
        rows: [] as ActionSessionRow[],
      };
    }

    const items = extractUniqueBookedItems(schedule, nowMs);
    const expiringSoon = items.filter((item) => {
      if (item.itemStatus !== 'CONFIRMED') return false;
      const startMs = parseIsoInstant(item.startTime).getTime();
      return nowMs >= startMs - 15 * 60_000 && nowMs <= startMs + 15 * 60_000;
    });

    const endedUnpaid = items.filter((item) => {
      const endMs = parseIsoInstant(item.endTime).getTime();
      return item.remainingAmount > 0 && nowMs >= endMs;
    });

    const endedUnpaidTotal = endedUnpaid.reduce((s, i) => s + i.remainingAmount, 0);
    const waitingCount = items.filter((i) => i.itemStatus === 'CONFIRMED').length;
    const completedCount = items.filter((i) => i.itemStatus === 'COMPLETED').length;
    const unpaidItems = items.filter(
      (i) => i.itemStatus === 'CHECKED_IN' && i.remainingAmount > 0 && nowMs >= parseIsoInstant(i.endTime).getTime(),
    );
    const playingCount = items.filter(
      (i) => i.itemStatus === 'CHECKED_IN' && !unpaidItems.some((u) => u.itemId === i.itemId),
    ).length;

    const openH = schedule.openHour;
    const closeH = schedule.closeHour;
    const peakStart = schedule.peakStartHour ?? 17;
    const peakEnd = schedule.peakEndHour ?? 21;
    const hoursPerCourtAll = Math.max(1, closeH - openH);
    const hoursPerCourtPeak = Math.max(1, peakEnd - peakStart);

    let bookedHoursAll = 0;
    let bookedHoursPeak = 0;
    const hourCounter = new Map<number, number>();

    const perCourtHours = schedule.courts.map((court) => {
      const bookedSlots = court.slots.filter((s) => s.status === 'BOOKED');
      const peakBookedSlots = bookedSlots.filter((s) => s.hour >= peakStart && s.hour < peakEnd);
      bookedHoursAll += bookedSlots.length;
      bookedHoursPeak += peakBookedSlots.length;
      for (const s of bookedSlots) {
        hourCounter.set(s.hour, (hourCounter.get(s.hour) ?? 0) + 1);
      }
      const hasOngoing = bookedSlots.some((s) => {
        const b = s.ownerBooking;
        if (!b) return false;
        const st = parseIsoInstant(b.startTime).getTime();
        const en = parseIsoInstant(b.endTime).getTime();
        return nowMs >= st && nowMs < en;
      });
      return {
        courtId: court.courtId,
        courtName: court.courtName,
        hours: chartMode === 'peak' ? peakBookedSlots.length : bookedSlots.length,
        maxHours: chartMode === 'peak' ? hoursPerCourtPeak : hoursPerCourtAll,
        hasOngoing,
      };
    });

    let bestHour = peakStart;
    let bestScore = -1;
    for (let h = openH; h < closeH; h++) {
      const score = (hourCounter.get(h) ?? 0) + (hourCounter.get(h + 1) ?? 0) + (hourCounter.get(h + 2) ?? 0);
      if (score > bestScore) {
        bestScore = score;
        bestHour = h;
      }
    }
    const busiestEnd = Math.min(closeH, bestHour + 3);
    const busiestRange = `${String(bestHour).padStart(2, '0')}:00–${String(busiestEnd).padStart(2, '0')}:00`;

    // Gộp các hạng mục cần xử lý tiếp theo (bỏ các ca đã COMPLETED hoàn tất)
    const activeItems = items.filter((i) => i.itemStatus !== 'COMPLETED');
    const rows: ActionSessionRow[] = activeItems
      .map((item) => {
        const startMs = parseIsoInstant(item.startTime).getTime();
        const endMs = parseIsoInstant(item.endTime).getTime();
        const isExpiring = item.itemStatus === 'CONFIRMED' && nowMs >= startMs - 15 * 60_000 && nowMs <= startMs + 15 * 60_000;
        const isUnpaidEnded = item.remainingAmount > 0 && nowMs >= endMs;
        const isPlaying = item.itemStatus === 'CHECKED_IN' && !isUnpaidEnded;

        let tagKind: SessionTagKind = 'WAITING';
        let tagText = 'Chờ nhận sân';
        let priority = 4;

        if (isExpiring) {
          tagKind = 'URGENT';
          tagText = 'Sắp hết hạn nhận';
          priority = 1;
        } else if (isUnpaidEnded || (item.itemStatus === 'CHECKED_IN' && item.remainingAmount > 0)) {
          tagKind = 'UNPAID';
          tagText = 'Chưa thu đủ';
          priority = 2;
        } else if (isPlaying) {
          tagKind = 'PLAYING';
          tagText = 'Đang chơi';
          priority = 3;
        }

        return {
          key: item.itemId,
          checkInCode: item.checkInCode,
          customerName: item.customerName || 'Khách tại quầy',
          courtsLabel: `${item.courtName} · ${formatTimeVn(item.startTime)} – ${formatTimeVn(item.endTime)}`,
          tagKind,
          tagText,
          remainingAmount: item.remainingAmount,
          firstItemId: item.itemId,
          priority,
          startMs,
        };
      })
      .sort((a, b) => a.priority - b.priority || a.startMs - b.startMs)
      .slice(0, 6);

    return {
      expiringSoon,
      endedUnpaid,
      endedUnpaidTotal,
      waitingCount,
      completedCount,
      playingCount,
      unpaidCount: unpaidItems.length,
      totalItems: items.length,
      bookedHoursAll,
      capacityAll: schedule.courts.length * hoursPerCourtAll,
      bookedHoursPeak,
      capacityPeak: schedule.courts.length * hoursPerCourtPeak,
      busiestRange,
      perCourtHours,
      rows,
    };
  }, [schedule, chartMode]);

  if (loading && !schedule) {
    return <Loading text="Đang tổng hợp dữ liệu ngày hôm nay..." />;
  }

  const shownBooked = chartMode === 'peak' ? metrics.bookedHoursPeak : metrics.bookedHoursAll;
  const shownCap = chartMode === 'peak' ? metrics.capacityPeak : metrics.capacityAll;
  const occupancyPct = shownCap > 0 ? ((shownBooked / shownCap) * 100).toFixed(1).replace('.', ',') : '0,0';
  const topHours = Math.max(0, ...metrics.perCourtHours.map((c) => c.hours));

  // Vẽ vòng tròn Donut bằng SVG stroke-dasharray (bán kính 56, chu vi ~351.86)
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const totalForRing = Math.max(1, metrics.totalItems);
  const segments = [
    { count: metrics.waitingCount, color: 'var(--color-primary)' },
    { count: metrics.completedCount, color: 'var(--color-text)' },
    { count: metrics.playingCount, color: 'var(--color-border-strong)' },
    { count: metrics.unpaidCount, color: 'var(--color-warning-border)' },
  ];
  let cumulativeOffset = 0;

  return (
    <div className={styles.page}>
      <header className={styles.greetingBar}>
        <div className={styles.greetText}>
          <p className={styles.dateLine}>{formatDateLong(today)}</p>
          <h1 className={styles.heading}>{greetingByHour()}</h1>
        </div>
        <div className={styles.quickActions}>
          <button type="button" className={styles.pillBtnOutline} onClick={() => setCheckInOpen(true)}>
            Check-in mã / QR
          </button>
          <Link to={routes.ownerDispatch} className={styles.pillBtnPrimary}>
            + Đặt sân tại quầy
          </Link>
        </div>
      </header>

      {error && <Alert tone="error">{error}</Alert>}

      <section className={styles.kpiGrid} aria-label="Chỉ số việc cần làm trong ngày">
        <button
          type="button"
          className={`${styles.kpiCard} ${styles.kpiCardDark}`}
          onClick={() =>
            metrics.expiringSoon.length > 0
              ? navigate(`${routes.ownerDispatch}?item=${metrics.expiringSoon[0].itemId}`)
              : setCheckInOpen(true)
          }
        >
          <div className={styles.kpiTop}>
            <span className={styles.iconBox} aria-hidden="true">
              <Clock size={20} />
            </span>
            <ArrowRight size={18} className={styles.arrowIcon} aria-hidden="true" />
          </div>
          <div className={styles.numberRow}>
            <span className={styles.kpiNumber}>{metrics.expiringSoon.length}</span>
            <span className={styles.kpiUnit}>ca</span>
          </div>
          <div className={styles.kpiMeta}>
            <span className={styles.kpiTitle}>Sắp hết hạn nhận sân</span>
            <span className={styles.kpiAction}>Check-in để giữ sân</span>
          </div>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() =>
            navigate(
              metrics.endedUnpaid[0]
                ? `${routes.ownerDispatch}?item=${metrics.endedUnpaid[0].itemId}`
                : routes.ownerDispatch,
            )
          }
        >
          <div className={styles.kpiTop}>
            <span className={styles.iconBox} aria-hidden="true">
              <CreditCard size={20} />
            </span>
            <ArrowRight size={18} className={styles.arrowIcon} aria-hidden="true" />
          </div>
          <div className={styles.numberRow}>
            <span className={styles.kpiNumber}>{metrics.endedUnpaid.length}</span>
            <span className={styles.kpiUnit}>ca</span>
          </div>
          <div className={styles.kpiMeta}>
            <span className={styles.kpiTitle}>Đã hết giờ, chưa thu đủ</span>
            <span className={styles.kpiAction}>
              {metrics.endedUnpaidTotal > 0 ? `Thu nốt ${formatMoney(metrics.endedUnpaidTotal)}` : 'Đã thu đủ các ca'}
            </span>
          </div>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() => navigate(routes.ownerDispatch)}
        >
          <div className={styles.kpiTop}>
            <span className={styles.iconBox} aria-hidden="true">
              <CalendarCheck size={20} />
            </span>
            <ArrowRight size={18} className={styles.arrowIcon} aria-hidden="true" />
          </div>
          <div className={styles.numberRow}>
            <span className={styles.kpiNumber}>{metrics.waitingCount}</span>
            <span className={styles.kpiUnit}>ca</span>
          </div>
          <div className={styles.kpiMeta}>
            <span className={styles.kpiTitle}>Chờ khách đến nhận</span>
            <span className={styles.kpiAction}>Xem lịch điều phối</span>
          </div>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() => navigate(routes.ownerDispatch)}
        >
          <div className={styles.kpiTop}>
            <span className={styles.iconBox} aria-hidden="true">
              <SquaresFour size={20} />
            </span>
            <ArrowRight size={18} className={styles.arrowIcon} aria-hidden="true" />
          </div>
          <div className={styles.numberRow}>
            <span className={styles.kpiNumber}>{metrics.bookedHoursAll}</span>
            <span className={styles.kpiUnit}>/ {metrics.capacityAll} h</span>
          </div>
          <div className={styles.kpiMeta}>
            <span className={styles.kpiTitle}>Khung giờ đã đặt hôm nay</span>
            <span className={styles.kpiAction}>Công suất 06 sân</span>
          </div>
        </button>
      </section>

      <section className={styles.chartsRow}>
        <div className={styles.panelCard}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Lấp đầy 06 sân hôm nay</h2>
            <div className={styles.chartToggle} role="tablist" aria-label="Chế độ xem công suất">
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'all'}
                className={`${styles.toggleBtn} ${chartMode === 'all' ? styles.toggleBtnActive : ''}`}
                onClick={() => setChartMode('all')}
              >
                Cả ngày
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'peak'}
                className={`${styles.toggleBtn} ${chartMode === 'peak' ? styles.toggleBtnActive : ''}`}
                onClick={() => setChartMode('peak')}
              >
                Cao điểm
              </button>
            </div>
          </div>

          <div className={styles.metricLine}>
            <p className={styles.metricBig}>
              {shownBooked} / {shownCap} giờ
            </p>
            <p className={styles.metricSub}>
              đạt {occupancyPct}% công suất · đông nhất khung {metrics.busiestRange}
            </p>
          </div>

          <div className={styles.plotArea} role="img" aria-label="Biểu đồ cột công suất 6 sân">
            <div className={styles.yAxis} aria-hidden="true">
              <span>{chartMode === 'peak' ? '4h' : '14h'}</span>
              <span>{chartMode === 'peak' ? '3h' : '10h'}</span>
              <span>{chartMode === 'peak' ? '2h' : '5h'}</span>
              <span>0h</span>
            </div>

            <div className={styles.barsRow}>
              {metrics.perCourtHours.map((court) => {
                const pct = court.maxHours > 0 ? Math.round((court.hours / court.maxHours) * 100) : 0;
                const isTop = topHours > 0 && court.hours === topHours;
                return (
                  <div key={court.courtId} className={styles.barCol}>
                    {isTop && (
                      <span className={styles.barTooltip}>
                        {court.hours} / {court.maxHours} giờ
                      </span>
                    )}
                    <div className={styles.barTrack}>
                      <div
                        className={`${styles.barFill} ${
                          court.hasOngoing
                            ? styles.barFillActive
                            : isTop
                              ? styles.barFillTop
                              : ''
                        }`}
                        style={{ height: `${Math.max(8, pct)}%` }}
                        title={`${court.courtName}: ${court.hours}/${court.maxHours} giờ`}
                      />
                    </div>
                    <span
                      className={`${styles.barLabel} ${isTop || court.hasOngoing ? styles.barLabelBold : ''}`}
                    >
                      {court.courtName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className={styles.panelCard}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>Ca đặt hôm nay</h2>
            <Link to={routes.ownerDispatch} className={styles.panelLink}>
              Xem lịch
            </Link>
          </div>

          <div className={styles.donutRow}>
            <div className={styles.donutBox}>
              <svg width="144" height="144" viewBox="0 0 144 144" aria-hidden="true">
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="var(--color-disabled-bg)"
                  strokeWidth="14"
                />
                {metrics.totalItems > 0 &&
                  segments.map((seg, idx) => {
                    if (seg.count <= 0) return null;
                    const len = (seg.count / totalForRing) * circumference;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += len;
                    return (
                      <circle
                        key={idx}
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="14"
                        strokeDasharray={`${Math.max(0, len - 3)} ${circumference}`}
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 72 72)"
                      />
                    );
                  })}
              </svg>
              <div className={styles.donutCenter}>
                <span className={styles.donutTotal}>{metrics.totalItems}</span>
                <span className={styles.donutCaption}>ca hôm nay</span>
              </div>
            </div>

            <div className={styles.statusLegend}>
              <div className={styles.legendStatRow}>
                <span className={styles.legendLabelWrap}>
                  <i className={`${styles.dot} ${styles.dotPrimary}`} aria-hidden="true" />
                  <span>Chờ nhận sân</span>
                </span>
                <span className={styles.legendCount}>{metrics.waitingCount}</span>
              </div>
              <div className={styles.legendStatRow}>
                <span className={styles.legendLabelWrap}>
                  <i className={`${styles.dot} ${styles.dotDark}`} aria-hidden="true" />
                  <span>Đã hoàn tất</span>
                </span>
                <span className={styles.legendCount}>{metrics.completedCount}</span>
              </div>
              <div className={styles.legendStatRow}>
                <span className={styles.legendLabelWrap}>
                  <i className={`${styles.dot} ${styles.dotMuted}`} aria-hidden="true" />
                  <span>Đang chơi</span>
                </span>
                <span className={styles.legendCount}>{metrics.playingCount}</span>
              </div>
              <div className={styles.legendStatRow}>
                <span className={styles.legendLabelWrap}>
                  <i className={`${styles.dot} ${styles.dotWarning}`} aria-hidden="true" />
                  <span>Chưa thu đủ</span>
                </span>
                <span className={styles.legendCount}>{metrics.unpaidCount}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.panelCard} aria-label="Ca cần xử lý tiếp theo">
        <div className={styles.panelHead}>
          <h2 className={styles.panelTitle}>Ca cần xử lý tiếp theo</h2>
          <Link to={routes.ownerDispatch} className={styles.panelLink}>
            Mở bảng điều phối
          </Link>
        </div>

        {metrics.rows.length === 0 ? (
          <p className={styles.emptySessions}>
            Hiện chưa có ca nào cần xử lý thêm trong ngày hôm nay.
          </p>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.sessionTable}>
              <thead>
                <tr>
                  <th>Mã nhận sân</th>
                  <th>Khách hàng</th>
                  <th>Sân &amp; khung giờ</th>
                  <th>Trạng thái</th>
                  <th>Còn phải thu</th>
                </tr>
              </thead>
              <tbody>
                {metrics.rows.map((row) => (
                  <tr
                    key={row.key}
                    className={styles.sessionRow}
                    onClick={() => navigate(`${routes.ownerDispatch}?item=${row.firstItemId}`)}
                  >
                    <td className={styles.codeStrong}>{row.checkInCode}</td>
                    <td>{row.customerName}</td>
                    <td>{row.courtsLabel}</td>
                    <td>
                      <span
                        className={`${styles.chip} ${
                          row.tagKind === 'URGENT'
                            ? styles.chipUrgent
                            : row.tagKind === 'UNPAID'
                              ? styles.chipUnpaid
                              : row.tagKind === 'PLAYING'
                                ? styles.chipPlaying
                                : styles.chipWaiting
                        }`}
                      >
                        {row.tagKind === 'URGENT' ? '● ' : ''}
                        {row.tagText}
                      </span>
                    </td>
                    <td className={styles.moneyStrong}>{formatMoney(row.remainingAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CheckInModal
        open={checkInOpen}
        courtNameById={courtNameById}
        onClose={() => setCheckInOpen(false)}
        onCheckedIn={() => void load()}
      />
    </div>
  );
}
