import { useEffect, useState } from 'react'
import { ArrowLeft, QrCode, XCircle } from '@phosphor-icons/react'
import { ApiError } from '../../lib/apiClient'
import { bookingApi } from './bookingApi'
import { BOOKING_STATUS_META, computeRemainingAmount, formatDateVn, formatMoney, pad2 } from './bookingUtils'
import styles from './MyBookingsPage.module.css'
import { OrderCard } from './OrderCard'
import type { BookingFilter, BookingOrderDetailDto, BookingOrderSummaryDto, RefundPreviewDto } from './types'

export function MyBookingsPage() {
  const [filter, setFilter] = useState<BookingFilter>('all')
  const [orders, setOrders] = useState<BookingOrderSummaryDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [detail, setDetail] = useState<BookingOrderDetailDto | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [cancelTargetItemId, setCancelTargetItemId] = useState<string | undefined>(undefined)
  const [refundPreview, setRefundPreview] = useState<RefundPreviewDto | null>(null)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function fetchOrders() {
      setLoading(true)
      setError(null)
      try {
        const data = await bookingApi.list(filter)
        if (!cancelled) setOrders(data)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Không thể tải danh sách lịch đặt.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void fetchOrders()
    return () => {
      cancelled = true
    }
  }, [filter])

  const openDetail = async (orderId: string) => {
    setLoadingDetail(true)
    setError(null)
    setFeedback(null)
    setRefundPreview(null)
    try {
      const data = await bookingApi.detail(orderId)
      setDetail(data)
    } catch (err) {
      setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Không thể tải chi tiết đơn đặt.')
    } finally {
      setLoadingDetail(false)
    }
  }

  const handlePreviewCancel = async (orderId: string, itemId?: string) => {
    setError(null)
    setFeedback(null)
    try {
      const preview = await bookingApi.previewCancel(orderId, itemId)
      setCancelTargetItemId(itemId)
      setRefundPreview(preview)
    } catch (err) {
      setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Không thể kiểm tra chính sách hoàn tiền.')
    }
  }

  const handleConfirmCancel = async () => {
    if (!detail) return
    setCancelling(true)
    setError(null)
    try {
      const res = cancelTargetItemId
        ? await bookingApi.cancelItem(detail.id, cancelTargetItemId)
        : await bookingApi.cancelOrder(detail.id)
      setDetail(res.order)
      setRefundPreview(null)
      setFeedback(`Đã hủy thành công. Số tiền hoàn: ${formatMoney(res.refund.refundAmount)}.`)
      const refreshed = await bookingApi.list(filter)
      setOrders(refreshed)
    } catch (err) {
      setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Hủy lịch thất bại.')
    } finally {
      setCancelling(false)
    }
  }

  if (detail) {
    const hasCancellable = detail.items.some((i) => i.canCancel)
    const remaining = computeRemainingAmount(detail.totalAmount, detail.paidAmount)

    return (
      <div className={styles.page}>
        <div>
          <button
            type="button"
            className={styles.btn}
            onClick={() => {
              setDetail(null)
              setRefundPreview(null)
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Quay lại Lịch đặt của tôi</span>
          </button>
        </div>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}
        {feedback && (
          <div className={styles.alertSuccess} role="status">
            {feedback}
          </div>
        )}

        <section className={styles.detailCard}>
          <div className={styles.cardTop}>
            <h1 className={styles.title}>Đơn {detail.code}</h1>
            <span className={`${styles.badge} ${styles.badgePrimary}`}>
              {BOOKING_STATUS_META[detail.status].label}
            </span>
          </div>

          {detail.checkInCode && (
            <div className={styles.checkInBox}>
              <div>
                <strong>Mã Check-in tại quầy</strong>
                <div className={styles.checkInCode}>{detail.checkInCode}</div>
              </div>
              <div>
                <QrCode size={40} aria-hidden="true" />
              </div>
            </div>
          )}

          <div className={styles.metaGrid}>
            <div>
              Tổng tiền đơn
              <span className={styles.metaValue}>{formatMoney(detail.totalAmount)}</span>
            </div>
            <div>
              Đã thanh toán
              <span className={styles.metaValue}>{formatMoney(detail.paidAmount)}</span>
            </div>
            <div>
              Còn thu tại quầy
              <span className={styles.metaValue}>{formatMoney(remaining)}</span>
            </div>
            <div>
              Đã hoàn tiền
              <span className={styles.metaValue}>{formatMoney(detail.refundedAmount)}</span>
            </div>
          </div>

          <div className={styles.itemList}>
            {detail.items.map((item) => (
              <div key={item.id} className={styles.itemRow}>
                <div>
                  <strong>{item.courtName}</strong> · {formatDateVn(item.date)} ({pad2(item.startHour)}:00–
                  {pad2(item.endHour)}:00)
                  <div>
                    {BOOKING_STATUS_META[item.status].label} · Giá {formatMoney(item.price)}
                  </div>
                </div>
                {item.canCancel && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnDanger}`}
                    onClick={() => void handlePreviewCancel(detail.id, item.id)}
                  >
                    <XCircle size={16} aria-hidden="true" />
                    <span>Hủy ca này</span>
                  </button>
                )}
              </div>
            ))}
          </div>

          {hasCancellable && (
            <div>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnDanger}`}
                onClick={() => void handlePreviewCancel(detail.id)}
              >
                <XCircle size={16} aria-hidden="true" />
                <span>Hủy toàn bộ các ca còn lại</span>
              </button>
            </div>
          )}

          {refundPreview && (
            <div className={styles.refundBox} role="region" aria-label="Xem trước hoàn tiền">
              <strong>Xác nhận chính sách hoàn tiền (UC-08)</strong>
              <div>{refundPreview.message}</div>
              <div>
                Đã trả: <strong>{formatMoney(refundPreview.paidAmount)}</strong> · Hoàn lại ({refundPreview.refundPercent}
                %): <strong>{formatMoney(refundPreview.refundAmount)}</strong> · Giữ lại:{' '}
                <strong>{formatMoney(refundPreview.retainedAmount)}</strong>
              </div>
              <div className={styles.tabs}>
                {refundPreview.allowed && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnDanger}`}
                    disabled={cancelling}
                    onClick={() => void handleConfirmCancel()}
                  >
                    {cancelling ? 'Đang xử lý...' : 'Xác nhận hủy'}
                  </button>
                )}
                <button type="button" className={styles.btn} onClick={() => setRefundPreview(null)}>
                  Đóng
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Lịch đặt của tôi</h1>
          <p className={styles.subtitle}>Theo dõi đơn đặt sân, lấy mã Check-in và hủy lịch theo chính sách hoàn tiền.</p>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Lọc lịch đặt">
          {(
            [
              ['all', 'Tất cả'],
              ['upcoming', 'Sắp tới'],
              ['history', 'Lịch sử'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              className={`${styles.btn} ${filter === key ? styles.btnPrimary : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <div className={styles.alertError} role="alert">
          {error}
        </div>
      )}

      {loading || loadingDetail ? (
        <div className={styles.stateBox}>Đang tải danh sách lịch đặt...</div>
      ) : orders.length === 0 ? (
        <div className={styles.stateBox}>Chưa có đơn đặt sân nào trong mục này.</div>
      ) : (
        <div className={styles.list}>
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} onOpenDetail={(id) => void openDetail(id)} />
          ))}
        </div>
      )}
    </div>
  )
}
