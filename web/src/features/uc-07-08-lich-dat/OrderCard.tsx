import { CalendarBlank, CaretRight } from '@phosphor-icons/react'
import { BOOKING_STATUS_META, computeRemainingAmount, formatDateVn, formatMoney } from './bookingUtils'
import styles from './MyBookingsPage.module.css'
import type { BookingOrderSummaryDto } from './types'

export interface OrderCardProps {
  order: BookingOrderSummaryDto
  onOpenDetail: (orderId: string) => void
}

export function OrderCard({ order, onOpenDetail }: OrderCardProps) {
  const statusMeta = BOOKING_STATUS_META[order.status]
  const badgeClass =
    statusMeta.tone === 'primary'
      ? styles.badgePrimary
      : statusMeta.tone === 'warning'
        ? styles.badgeWarning
        : statusMeta.tone === 'danger'
          ? styles.badgeDanger
          : styles.badgeNeutral

  const remaining = computeRemainingAmount(order.totalAmount, order.paidAmount)

  return (
    <article className={styles.orderCard}>
      <div className={styles.cardTop}>
        <span className={styles.orderCode}>{order.code}</span>
        <span className={`${styles.badge} ${badgeClass}`}>{statusMeta.label}</span>
      </div>

      <div className={styles.metaGrid}>
        <div>
          Ngày chơi đầu
          <span className={styles.metaValue}>
            <CalendarBlank size={14} aria-hidden="true" /> {formatDateVn(order.firstDate)}
          </span>
        </div>
        <div>
          Quy mô
          <span className={styles.metaValue}>
            {order.courtCount} sân · {order.slotCount} giờ
          </span>
        </div>
        <div>
          Đã thanh toán
          <span className={styles.metaValue}>{formatMoney(order.paidAmount)}</span>
        </div>
        <div>
          Còn thu tại quầy
          <span className={styles.metaValue}>{formatMoney(remaining)}</span>
        </div>
      </div>

      <button type="button" className={styles.btn} onClick={() => onOpenDetail(order.id)}>
        <span>Xem chi tiết &amp; Check-in</span>
        <CaretRight size={16} aria-hidden="true" />
      </button>
    </article>
  )
}
