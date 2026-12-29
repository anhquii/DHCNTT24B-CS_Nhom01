import { useCallback, useEffect, useState } from 'react'
import { ArrowClockwise, CalendarBlank, Trash } from '@phosphor-icons/react'
import { ApiError } from '../../lib/apiClient'
import { addDaysIso, formatDateVn, formatMoney, getTodayIso, pad2, slotKey } from './format'
import { scheduleApi } from './scheduleApi'
import styles from './SchedulePage.module.css'
import { SlotGrid } from './SlotGrid'
import type { PriceRuleDto, ScheduleDto, SelectedSlot, Tier } from './types'

type PeriodFilter = 'all' | 'morning' | 'afternoon' | 'evening'

export function SchedulePage() {
  const today = getTodayIso()
  const [date, setDate] = useState<string>(today)
  const [tier, setTier] = useState<Tier>('REGULAR')
  const [period, setPeriod] = useState<PeriodFilter>('all')

  const [schedule, setSchedule] = useState<ScheduleDto | null>(null)
  const [priceRules, setPriceRules] = useState<PriceRuleDto[]>([])
  const [selected, setSelected] = useState<SelectedSlot[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [sched, rules] = await Promise.all([scheduleApi.schedule(date, tier), scheduleApi.priceRules()])
      setSchedule(sched)
      setPriceRules(rules)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`[${err.code}] ${err.message}`)
      } else {
        setError('Không thể tải lịch sân lúc này. Vui lòng kiểm tra kết nối máy chủ.')
      }
    } finally {
      setLoading(false)
    }
  }, [date, tier])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate)
    setSelected([])
    setNotice(null)
  }

  const handleToggleSlot = (slot: SelectedSlot) => {
    setNotice(null)
    const key = slotKey(slot.courtId, slot.hour)
    setSelected((prev) => {
      const exists = prev.some((s) => slotKey(s.courtId, s.hour) === key)
      return exists ? prev.filter((s) => slotKey(s.courtId, s.hour) !== key) : [...prev, slot]
    })
  }

  const totalAmount = selected.reduce((sum, s) => sum + s.price, 0)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Lịch sân cầu lông</h1>
          <p className={styles.subtitle}>
            Xem khung giờ trống theo ngày ({formatDateVn(date)}) và bảng giá chuẩn SportHub.
          </p>
        </div>

        <button type="button" className={styles.btn} onClick={() => void loadData()}>
          <ArrowClockwise size={16} aria-hidden="true" />
          <span>Tải lại lịch</span>
        </button>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.controlGroup}>
          <CalendarBlank size={18} aria-hidden="true" />
          <input
            type="date"
            aria-label="Chọn ngày xem lịch"
            className={styles.dateInput}
            min={today}
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
          />
          <button
            type="button"
            className={`${styles.btn} ${date === today ? styles.btnActive : ''}`}
            onClick={() => handleDateChange(today)}
          >
            Hôm nay
          </button>
          <button
            type="button"
            className={`${styles.btn} ${date === addDaysIso(today, 1) ? styles.btnActive : ''}`}
            onClick={() => handleDateChange(addDaysIso(today, 1))}
          >
            Ngày mai
          </button>
        </div>

        <div className={styles.controlGroup} role="group" aria-label="Lọc buổi">
          {(
            [
              ['all', 'Cả ngày'],
              ['morning', 'Sáng'],
              ['afternoon', 'Chiều'],
              ['evening', 'Tối'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`${styles.btn} ${period === key ? styles.btnActive : ''}`}
              onClick={() => setPeriod(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.controlGroup} role="group" aria-label="Xem giá theo hạng">
          <button
            type="button"
            className={`${styles.btn} ${tier === 'REGULAR' ? styles.btnActive : ''}`}
            onClick={() => setTier('REGULAR')}
          >
            Giá Thường
          </button>
          <button
            type="button"
            className={`${styles.btn} ${tier === 'PRO' ? styles.btnActive : ''}`}
            onClick={() => setTier('PRO')}
          >
            Giá Pro
          </button>
        </div>
      </div>

      {notice && (
        <div className={styles.alert} role="alert">
          <span>{notice}</span>
          <button type="button" className={styles.btn} onClick={() => setNotice(null)}>
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div className={`${styles.alert} ${styles.alertError}`} role="alert">
          <span>{error}</span>
          <button type="button" className={styles.btn} onClick={() => void loadData()}>
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className={styles.stateBox}>Đang tải lưới giờ sân...</div>
      ) : schedule ? (
        <SlotGrid
          date={schedule.date}
          openHour={schedule.openHour}
          closeHour={schedule.closeHour}
          courts={schedule.courts}
          tier={tier}
          role="CUSTOMER"
          selected={selected}
          periodFilter={period}
          onToggle={handleToggleSlot}
          onRejected={(code, msg) => setNotice(`[${code}] ${msg}`)}
        />
      ) : (
        <div className={styles.stateBox}>Chưa có dữ liệu lịch sân cho ngày {formatDateVn(date)}.</div>
      )}

      {selected.length > 0 && (
        <section className={styles.selectionBar} aria-label="Khung giờ đang chọn">
          <div className={styles.selectionMeta}>
            <strong>Đã chọn {selected.length} khung giờ:</strong>
            <span>
              {selected.map((s) => `${s.courtName} (${pad2(s.hour)}:00–${pad2(s.hour + 1)}:00)`).join(', ')}
            </span>
          </div>
          <div className={styles.controlGroup}>
            <span className={styles.selectionTotal}>{formatMoney(totalAmount)}</span>
            <button type="button" className={styles.btn} onClick={() => setSelected([])}>
              <Trash size={16} aria-hidden="true" />
              <span>Bỏ chọn</span>
            </button>
          </div>
        </section>
      )}

      {priceRules.length > 0 && (
        <section className={styles.priceCard}>
          <h2 className={styles.sectionTitle}>Bảng giá khung giờ</h2>
          <table className={styles.priceTable}>
            <thead>
              <tr>
                <th>Khung giờ</th>
                <th>Thời gian</th>
                <th>Khách Thường</th>
                <th>Thành viên Pro</th>
              </tr>
            </thead>
            <tbody>
              {priceRules.map((rule) => (
                <tr key={rule.id}>
                  <td>{rule.name}</td>
                  <td>
                    {pad2(rule.startHour)}:00 – {pad2(rule.endHour)}:00
                  </td>
                  <td>{formatMoney(rule.regularPrice)}</td>
                  <td>{formatMoney(rule.proPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
