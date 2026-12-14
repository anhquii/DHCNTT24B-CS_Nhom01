import { useEffect, useState, type ReactNode } from 'react'
import { Clock } from '@phosphor-icons/react'
import { formatMoney, hasAlternateHourGap, pad2, slotKey } from './format'
import styles from './SlotGrid.module.css'
import type { CourtScheduleDto, DispatchSubStatus, Role, SelectedSlot, SlotDto, Tier } from './types'

const DISPATCH_SUB_LABEL: Record<DispatchSubStatus, string> = {
  WAITING_CHECKIN: 'Chờ nhận',
  CHECKED_IN: 'Đã nhận',
  UNPAID: 'Chưa thu',
}

export interface SlotGridProps {
  date: string
  openHour: number
  closeHour: number
  courts: CourtScheduleDto[]
  tier: Tier
  /** Vai trò người xem (docs 05 mục 3): CUSTOMER hoặc OWNER (cho phép bấm ô đang diễn ra D-01 và ô Đỏ điều phối). */
  role?: Role
  selected: SelectedSlot[]
  onToggle: (slot: SelectedSlot) => void
  onSelectBookedSlot?: (court: CourtScheduleDto, slot: SlotDto) => void
  onRejected?: (code: string, message: string) => void
  activeCourtId?: number
  onSelectCourt?: (courtId: number) => void
  periodFilter?: 'all' | 'morning' | 'afternoon' | 'evening'
  dateControl?: ReactNode
}

export function SlotGrid({
  date,
  openHour,
  closeHour,
  courts,
  tier,
  role = 'CUSTOMER',
  selected,
  onToggle,
  onSelectBookedSlot,
  onRejected,
  activeCourtId,
  onSelectCourt,
  periodFilter = 'all',
  dateControl,
}: SlotGridProps) {
  const [internalCourtId, setInternalCourtId] = useState<number>(() => courts[0]?.courtId ?? 1)
  const currentCourtId = activeCourtId ?? internalCourtId
  const activeCourt = courts.find((c) => c.courtId === currentCourtId) ?? courts[0]

  useEffect(() => {
    if (activeCourtId === undefined && courts.length > 0 && !courts.some((c) => c.courtId === internalCourtId)) {
      setInternalCourtId(courts[0].courtId)
    }
  }, [activeCourtId, courts, internalCourtId])

  if (!activeCourt) return null

  const hours: number[] = []
  for (let h = openHour; h < closeHour; h++) hours.push(h)

  const visibleHours = hours.filter((hour) => {
    if (periodFilter === 'morning') return hour < 12
    if (periodFilter === 'afternoon') return hour >= 12 && hour < 17
    if (periodFilter === 'evening') return hour >= 17
    return true
  })

  const selectedSet = new Set(selected.map((s) => slotKey(s.courtId, s.hour)))

  const handleSelectCourt = (courtId: number) => {
    if (onSelectCourt) onSelectCourt(courtId)
    else setInternalCourtId(courtId)
  }

  const handleClick = (court: CourtScheduleDto, slot: SlotDto) => {
    const canOwnerBookOngoing = role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing

    if (slot.status === 'PAST' && !canOwnerBookOngoing) {
      onRejected?.('E-SportHub-001', 'Khung giờ đã qua hoặc đang diễn ra, không thể đặt.')
      return
    }

    if (slot.status === 'BOOKED') {
      if (role === 'OWNER') {
        onSelectBookedSlot?.(court, slot)
        return
      }
      onRejected?.('E-SportHub-002', 'Khung giờ này đã có người đặt.')
      return
    }

    const item: SelectedSlot = {
      courtId: court.courtId,
      courtName: court.courtName,
      date,
      hour: slot.hour,
      price: slot.price,
    }

    const isSelected = selectedSet.has(slotKey(court.courtId, slot.hour))
    // BR-006: chỉ áp dụng chống đặt xen kẽ cho Khách hàng Gói Thường
    if (role === 'CUSTOMER' && tier === 'REGULAR') {
      const next = isSelected
        ? selected.filter((s) => slotKey(s.courtId, s.hour) !== slotKey(court.courtId, slot.hour))
        : [...selected, item]
      if (hasAlternateHourGap(next, court.courtId)) {
        onRejected?.('E-SportHub-003', 'Gói Thường không được đặt xen kẽ bỏ trống 1 giờ trên cùng một sân.')
        return
      }
    }

    onToggle(item)
  }

  const availableCount = visibleHours.filter((h) => {
    const slot = activeCourt.slots.find((s) => s.hour === h)
    if (!slot) return false
    return slot.status === 'AVAILABLE' || (role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing)
  }).length

  return (
    <div className={styles.wrapper}>
      <div className={styles.courtTabs} role="tablist" aria-label="Chọn sân cầu lông">
        {courts.map((c) => {
          const pickedCount = selected.filter((s) => s.courtId === c.courtId).length
          const isActive = c.courtId === activeCourt.courtId
          return (
            <button
              key={c.courtId}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`${styles.courtTab} ${isActive ? styles.courtTabActive : ''}`}
              onClick={() => handleSelectCourt(c.courtId)}
            >
              <span>{c.courtName}</span>
              {pickedCount > 0 && <span className={styles.courtBadge}>{pickedCount}</span>}
            </button>
          )
        })}
      </div>

      <section className={styles.card}>
        <div className={styles.cardHead}>
          <div className={styles.titleGroup}>
            <div className={styles.courtNumber} aria-hidden="true">
              {activeCourt.courtId}
            </div>
            <h2 className={styles.cardTitle}>Lưới giờ — {activeCourt.courtName}</h2>
          </div>

          {dateControl}

          <span className={styles.availPill}>
            <Clock size={16} aria-hidden="true" />
            <span>
              Còn {availableCount}/{visibleHours.length} giờ trống
            </span>
          </span>
        </div>

        <div className={styles.legend} aria-label="Chú thích trạng thái ô giờ">
          <span className={styles.legendItem}>
            <i className={`${styles.swatch} ${styles.swatchFree}`} aria-hidden="true" />
            <span>Trống</span>
          </span>
          <span className={styles.legendItem}>
            <i className={`${styles.swatch} ${styles.swatchSelected}`} aria-hidden="true" />
            <span>Đang chọn</span>
          </span>
          <span className={styles.legendItem}>
            <i className={`${styles.swatch} ${styles.swatchBooked}`} aria-hidden="true" />
            <span>Đã đặt</span>
          </span>
          <span className={styles.legendItem}>
            <i className={`${styles.swatch} ${styles.swatchPast}`} aria-hidden="true" />
            <span>Quá giờ</span>
          </span>
        </div>

        <div className={styles.grid}>
          {visibleHours.map((h) => {
            const slot = activeCourt.slots.find((s) => s.hour === h)
            if (!slot) return null

            const isSelected = selectedSet.has(slotKey(activeCourt.courtId, slot.hour))
            const isOwnerOngoing = role === 'OWNER' && slot.status === 'PAST' && !!slot.isOngoing
            const isDisabledForRole =
              (slot.status === 'PAST' && !isOwnerOngoing) || (slot.status === 'BOOKED' && role === 'CUSTOMER')

            let cardClass = styles.slotPast
            if (isSelected) cardClass = styles.slotSelected
            else if (slot.status === 'AVAILABLE' || isOwnerOngoing) cardClass = styles.slotFree
            else if (slot.status === 'BOOKED') {
              cardClass = `${styles.slotBooked} ${role === 'OWNER' ? styles.slotBookedClickable : ''}`
            }

            let statusLabel: string
            if (isSelected) statusLabel = 'Đang chọn'
            else if (isOwnerOngoing) statusLabel = 'Đang diễn ra'
            else if (slot.status === 'AVAILABLE') statusLabel = slot.isPeak ? 'Trống · Cao điểm' : 'Trống'
            else if (slot.status === 'BOOKED') {
              const sub =
                role === 'OWNER' && slot.dispatchSubStatus ? ` · ${DISPATCH_SUB_LABEL[slot.dispatchSubStatus]}` : ''
              statusLabel = `Đã đặt${sub}`
            } else statusLabel = 'Quá giờ'

            const priceLabel =
              isSelected || slot.status === 'AVAILABLE' || isOwnerOngoing ? formatMoney(slot.price) : '—'

            return (
              <button
                key={h}
                type="button"
                className={`${styles.slotCard} ${cardClass}`}
                aria-pressed={isSelected}
                aria-disabled={isDisabledForRole || undefined}
                aria-label={`${activeCourt.courtName}, ${slot.label}, ${statusLabel}, ${formatMoney(slot.price)}`}
                onClick={() => handleClick(activeCourt, slot)}
              >
                <div className={styles.slotTime}>
                  {pad2(h)}:00 – {pad2(h + 1)}:00
                </div>
                <div className={styles.slotBottom}>
                  <span className={styles.slotStatus}>{statusLabel}</span>
                  <span className={styles.slotPrice}>{priceLabel}</span>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}
