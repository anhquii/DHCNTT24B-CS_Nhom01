import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../lib/client';
import { revenueApi as ownerApi } from './revenueApi';
import type { CourtRevenueBreakdownDto, OwnerRevenueReportDto } from '../../lib/types';
import { Alert, Loading } from '../../shared/Feedback';
import { MoneyText, Table, type Column } from '../../shared/ui';
import { useLiveToday } from '../../shared/useLiveToday';
import { addDays, formatDate } from '../../lib/format';

type PresetRange = 'day' | 'week' | 'month';

export function OwnerRevenuePage() {
  const today = useLiveToday();
  const [preset, setPreset] = useState<PresetRange>('week');
  const [fromDate, setFromDate] = useState<string>(() => addDays(today, -6));
  const [toDate, setToDate] = useState<string>(() => today);
  const [report, setReport] = useState<OwnerRevenueReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (next: PresetRange) => {
    setPreset(next);
    if (next === 'day') {
      setFromDate(today);
      setToDate(today);
    } else if (next === 'week') {
      setFromDate(addDays(today, -6));
      setToDate(today);
    } else {
      setFromDate(addDays(today, -29));
      setToDate(today);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await ownerApi.revenue(fromDate, toDate);
        if (!active) return;
        setReport(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Không tải được báo cáo doanh thu.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fromDate, toDate]);

  const courtColumns: Column<CourtRevenueBreakdownDto>[] = [
    { key: 'court', header: 'Sân đấu', render: (c) => <strong>{c.courtName}</strong> },
    {
      key: 'hours',
      header: 'Số giờ đã đặt',
      align: 'center',
      render: (c) => <span>{c.bookedHours} giờ</span>,
    },
    {
      key: 'occupancy',
      header: 'Tỷ lệ lấp đầy',
      render: (c) => (
        <div className="occupancy-cell">
          <div className="occupancy-track">
            <div
              className="occupancy-fill"
              style={{ width: `${Math.max(4, c.occupancyPercent)}%` }}
            />
          </div>
          <span>{c.occupancyPercent}%</span>
        </div>
      ),
    },
    {
      key: 'gross',
      header: 'Doanh thu gốc',
      align: 'right',
      render: (c) => <MoneyText value={c.grossRevenue} />,
    },
    {
      key: 'refund',
      header: 'Hoàn hủy đơn',
      align: 'right',
      render: (c) => (
        <span style={{ color: c.refundAmount > 0 ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
          {c.refundAmount > 0 ? '-' : ''}
          <MoneyText value={c.refundAmount} />
        </span>
      ),
    },
    {
      key: 'net',
      header: 'Thực thu',
      align: 'right',
      render: (c) => (
        <strong style={{ color: 'var(--color-primary)' }}>
          <MoneyText value={c.netRevenue} />
        </strong>
      ),
    },
  ];

  const maxDailyNet = Math.max(
    1,
    ...(report?.dailySeries.map((d) => Math.max(d.netRevenue, d.bookingRevenue)) ?? [1])
  );

  return (
    <div className="stack">
      <div className="page-banner">
        <div>
          <span className="badge badge-warning" style={{ marginBottom: 8 }}>
            Quản trị Chủ sân (OWNER) · UC-15
          </span>
          <h1>Thống kê Doanh thu &amp; Hiệu suất sân</h1>
          <p className="muted" style={{ margin: 0 }}>
            Tổng hợp doanh thu đặt sân, gói hội viên Pro, khoản hoàn tiền hủy lịch và hiệu suất khai thác từng sân.
          </p>
        </div>
        <div className="row-gap">
          <Link to="/owner/courts" className="btn btn-secondary">
            ← Cấu hình Sân &amp; Bảng giá (UC-14)
          </Link>
        </div>
      </div>

      {/* Bộ lọc kỳ thống kê */}
      <div className="card owner-filter-bar">
        <div className="tabs" role="tablist" aria-label="Chọn kỳ báo cáo">
          {(['day', 'week', 'month'] as PresetRange[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`tab ${preset === key ? 'tab-active' : ''}`}
              onClick={() => applyPreset(key)}
            >
              {key === 'day' ? 'Hôm nay' : key === 'week' ? 'Tuần (7 ngày)' : 'Tháng (30 ngày)'}
            </button>
          ))}
        </div>

        <div className="owner-date-inputs">
          <label>
            <span>Từ ngày</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => e.target.value && setFromDate(e.target.value)}
            />
          </label>
          <label>
            <span>Đến ngày</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => e.target.value && setToDate(e.target.value)}
            />
          </label>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {loading || !report ? (
        <Loading text="Đang tổng hợp số liệu doanh thu..." />
      ) : (
        <>
          {/* 4 thẻ chỉ số KPI tổng quan — 03 nguồn doanh thu chuẩn FR-014 */}
          <div className="owner-kpi-grid">
            <div className="card owner-kpi-card is-highlight">
              <span className="owner-kpi-label">Tổng doanh thu (03 nguồn)</span>
              <div className="owner-kpi-value">
                <MoneyText value={report.netRevenue} />
              </div>
              <span className="muted small">
                {report.completedItems} ca hoàn tất · {report.cancelledItems} ca hủy · {report.noShowItems} ca quá hạn
              </span>
            </div>

            <div className="card owner-kpi-card">
              <span className="owner-kpi-label">Nguồn 1: Ca chơi hoàn tất</span>
              <div className="owner-kpi-value">
                <MoneyText value={report.completedBookingRevenue} />
              </div>
              <span className="muted small">Tổng tiền các hạng mục COMPLETED ({report.totalBookedHours}h sân)</span>
            </div>

            <div className="card owner-kpi-card">
              <span className="owner-kpi-label">Nguồn 2: Tiền cọc giữ lại</span>
              <div className="owner-kpi-value" style={{ color: 'var(--color-danger)' }}>
                <MoneyText value={report.retainedDepositRevenue} />
              </div>
              <span className="muted small">
                Từ {report.cancelledItems + report.noShowItems} ca hủy / quá hạn nhận sân
              </span>
            </div>

            <div className="card owner-kpi-card">
              <span className="owner-kpi-label">Nguồn 3: Phí Gói Pro</span>
              <div className="owner-kpi-value" style={{ color: 'var(--color-info)' }}>
                <MoneyText value={report.membershipRevenue} />
              </div>
              <span className="muted small">Tổng phí đăng ký &amp; gia hạn Gói Pro</span>
            </div>
          </div>

          {/* Biểu đồ cột doanh thu theo ngày */}
          <section className="card stack">
            <div className="owner-section-head">
              <div>
                <h2>Biểu đồ doanh thu theo ngày</h2>
                <p className="muted small" style={{ margin: 0 }}>
                  Kỳ báo cáo: {formatDate(report.fromDate)} – {formatDate(report.toDate)}
                </p>
              </div>
            </div>

            <div className="revenue-chart-legend" aria-label="Chú giải biểu đồ doanh thu">
              <span className="revenue-legend-item">
                <i className="revenue-legend-swatch" aria-hidden="true" />
                <span>Tổng thực thu ngày (03 nguồn: Ca hoàn tất + Cọc giữ lại + Phí Gói Pro), đơn vị nghìn đồng (k)</span>
              </span>
            </div>

            <div className="revenue-chart-box" role="img" aria-label="Biểu đồ doanh thu theo ngày">
              {report.dailySeries.map((point) => {
                const heightPct =
                  point.netRevenue > 0
                    ? Math.max(8, Math.round((point.netRevenue / maxDailyNet) * 100))
                    : 3;
                const shortDate = point.date.slice(8, 10) + '/' + point.date.slice(5, 7);
                return (
                  <div key={point.date} className="revenue-bar-col">
                    <span className="revenue-bar-amount">
                      {point.netRevenue > 0
                        ? `${Math.round(point.netRevenue / 1000)}k`
                        : '0'}
                    </span>
                    <div className="revenue-bar-track">
                      <div
                        className={`revenue-bar-fill ${point.netRevenue > 0 ? 'has-value' : ''}`}
                        style={{ height: `${heightPct}%` }}
                        title={`${formatDate(point.date)}: ${point.netRevenue.toLocaleString('vi-VN')}đ (${point.bookedHours}h sân)`}
                      />
                    </div>
                    <span className="revenue-bar-date">{shortDate}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Bảng hiệu suất & doanh thu chi tiết theo từng sân */}
          <section className="card stack">
            <div>
              <h2>Chi tiết doanh thu theo từng sân (Sân 1 – Sân 6)</h2>
              <p className="muted small" style={{ margin: 0 }}>
                Đối chiếu số giờ đặt thực tế, tỷ lệ lấp đầy khung giờ mở cửa (08:00–22:00) và doanh thu ròng.
              </p>
            </div>
            <Table
              columns={courtColumns}
              rows={report.courtBreakdown}
              rowKey={(c) => c.courtId}
            />
          </section>
        </>
      )}
    </div>
  );
}
