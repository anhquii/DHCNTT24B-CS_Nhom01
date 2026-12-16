import { useEffect, useState } from 'react'
import { ChartBar } from '@phosphor-icons/react'
import { ApiError } from '../../lib/apiClient'
import styles from './OwnerRevenuePage.module.css'
import { revenueApi } from './revenueApi'
import { formatDateVn, formatMoney, getDefaultDateRange, sumThreeSources } from './revenueUtils'
import type { OwnerRevenueReportDto } from './types'

export function OwnerRevenuePage() {
  const initialRange = getDefaultDateRange()
  const [fromDate, setFromDate] = useState(initialRange.fromDate)
  const [toDate, setToDate] = useState(initialRange.toDate)
  const [report, setReport] = useState<OwnerRevenueReportDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (fromDate > toDate) {
      return
    }
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const data = await revenueApi.report(fromDate, toDate)
        if (!cancelled) setReport(data)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Không thể tải báo cáo doanh thu.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [fromDate, toDate])

  const invalidRange = fromDate > toDate

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>
            <ChartBar size={26} aria-hidden="true" /> Thống kê doanh thu
          </h1>
          <p className={styles.subtitle}>
            Tổng hợp 03 nguồn doanh thu chuẩn SportHub (Ca chơi hoàn tất, Tiền cọc giữ lại, Phí Gói Pro).
          </p>
        </div>
      </header>

      <div className={styles.filterBar}>
        <label className={styles.field}>
          <span>Từ ngày</span>
          <input
            type="date"
            className={styles.input}
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Đến ngày</span>
          <input type="date" className={styles.input} value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
      </div>

      {invalidRange && (
        <div className={styles.alertError} role="alert">
          Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.
        </div>
      )}

      {error && !invalidRange && (
        <div className={styles.alertError} role="alert">
          {error}
        </div>
      )}

      {loading && !invalidRange ? (
        <div className={styles.stateBox}>Đang tổng hợp số liệu doanh thu...</div>
      ) : report && !invalidRange ? (
        <>
          <section className={styles.kpiGrid} aria-label="Tổng quan 03 nguồn doanh thu">
            <article className={`${styles.kpiCard} ${styles.kpiCardHighlight}`}>
              <span className={styles.kpiLabel}>Tổng doanh thu thực nhận</span>
              <strong className={`${styles.kpiValue} ${styles.kpiValuePrimary}`}>
                {formatMoney(sumThreeSources(report))}
              </strong>
            </article>
            <article className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Nguồn 1: Ca chơi hoàn tất</span>
              <strong className={styles.kpiValue}>{formatMoney(report.completedBookingRevenue)}</strong>
            </article>
            <article className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Nguồn 2: Cọc giữ lại (hủy / quá giờ)</span>
              <strong className={styles.kpiValue}>{formatMoney(report.retainedDepositRevenue)}</strong>
            </article>
            <article className={styles.kpiCard}>
              <span className={styles.kpiLabel}>Nguồn 3: Phí Gói Pro</span>
              <strong className={styles.kpiValue}>{formatMoney(report.membershipRevenue)}</strong>
            </article>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Hiệu suất theo từng sân</h2>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Sân</th>
                  <th>Giờ đã đặt</th>
                  <th>Tỷ lệ lấp đầy</th>
                  <th>Doanh thu gộp</th>
                  <th>Đã hoàn</th>
                  <th>Thực nhận</th>
                </tr>
              </thead>
              <tbody>
                {report.courtBreakdown.map((c) => (
                  <tr key={c.courtId}>
                    <td>{c.courtName}</td>
                    <td>{c.bookedHours} giờ</td>
                    <td>{c.occupancyPercent}%</td>
                    <td>{formatMoney(c.grossRevenue)}</td>
                    <td>{formatMoney(c.refundAmount)}</td>
                    <td>{formatMoney(c.netRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Chi tiết doanh thu theo ngày</h2>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Giờ đặt</th>
                  <th>Ca hoàn tất</th>
                  <th>Cọc giữ lại</th>
                  <th>Gói Pro</th>
                  <th>Hoàn tiền</th>
                  <th>Thực nhận</th>
                </tr>
              </thead>
              <tbody>
                {report.dailySeries.map((d) => (
                  <tr key={d.date}>
                    <td>{formatDateVn(d.date)}</td>
                    <td>{d.bookedHours} giờ</td>
                    <td>{formatMoney(d.bookingRevenue)}</td>
                    <td>{formatMoney(d.retainedDepositRevenue)}</td>
                    <td>{formatMoney(d.membershipRevenue)}</td>
                    <td>{formatMoney(d.refundAmount)}</td>
                    <td>{formatMoney(d.netRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      ) : (
        !invalidRange && <div className={styles.stateBox}>Chưa có dữ liệu doanh thu trong khoảng thời gian này.</div>
      )}
    </div>
  )
}
