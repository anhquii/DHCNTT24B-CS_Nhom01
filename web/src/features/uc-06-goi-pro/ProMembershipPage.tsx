import { useEffect, useState } from 'react'
import { CheckCircle, Crown, QrCode } from '@phosphor-icons/react'
import { ApiError } from '../../lib/apiClient'
import { membershipApi } from './membershipApi'
import { formatDateVn, formatMoney, PAYMENT_STATUS_LABEL } from './membershipUtils'
import styles from './ProMembershipPage.module.css'
import type { MembershipOrderDto, MembershipPlanDto, MembershipStatusDto } from './types'

export function ProMembershipPage() {
  const [plans, setPlans] = useState<MembershipPlanDto[]>([])
  const [status, setStatus] = useState<MembershipStatusDto | null>(null)
  const [orders, setOrders] = useState<MembershipOrderDto[]>([])
  const [pendingOrder, setPendingOrder] = useState<MembershipOrderDto | null>(null)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [planList, myStatus, myOrders] = await Promise.all([
          membershipApi.plans(),
          membershipApi.myStatus(),
          membershipApi.myOrders(),
        ])
        if (!cancelled) {
          setPlans(planList)
          setStatus(myStatus)
          setOrders(myOrders)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Không thể tải thông tin Gói Pro.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const handleBuy = async (planCode: string) => {
    setSubmitting(true)
    setError(null)
    setNotice(null)
    try {
      const created = await membershipApi.createOrder(planCode)
      setPendingOrder(created)
      setOrders((prev) => [created, ...prev])
    } catch (err) {
      setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Không thể tạo đơn mua Gói Pro.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirm = async (orderId: string) => {
    setSubmitting(true)
    setError(null)
    try {
      const confirmed = await membershipApi.confirmOrder(orderId)
      setPendingOrder(null)
      setNotice(`Kích hoạt ${confirmed.planName} thành công! Hiệu lực đến ${formatDateVn(confirmed.proEndUtc)}.`)
      const [myStatus, myOrders] = await Promise.all([membershipApi.myStatus(), membershipApi.myOrders()])
      setStatus(myStatus)
      setOrders(myOrders)
    } catch (err) {
      setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Xác nhận thanh toán thất bại.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Mua Gói Pro</h1>
        <p className={styles.subtitle}>Nâng cấp thành viên Pro để hưởng giá ưu đãi theo giờ và đặt lịch linh hoạt.</p>
      </header>

      {error && (
        <div className={styles.alertError} role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className={styles.alertSuccess} role="status">
          {notice}
        </div>
      )}

      {status && (
        <section className={styles.statusBanner} aria-label="Trạng thái thành viên hiện tại">
          <div>
            <div className={styles.statusTitle}>
              <Crown size={22} aria-hidden="true" />
              <span>Hạng hiện tại: {status.isPro ? 'Thành viên Pro' : 'Khách Thường'}</span>
            </div>
            <div>
              {status.isPro
                ? `Hết hạn ngày ${formatDateVn(status.proExpiresAtUtc)} (còn ${status.remainingDays} ngày).`
                : 'Đăng ký Gói Pro để mở khóa giá sân ưu đãi và miễn giới hạn đặt xen kẽ.'}
            </div>
          </div>
        </section>
      )}

      {pendingOrder && (
        <section className={styles.qrBox} aria-label="Thanh toán QR Gói Pro">
          <div>
            <strong>Đơn chờ thanh toán: {pendingOrder.code}</strong>
            <div>
              {pendingOrder.planName} · Số tiền: <strong>{formatMoney(pendingOrder.amount)}</strong>
            </div>
            {pendingOrder.qrContent && <div>Mã QR: {pendingOrder.qrContent}</div>}
          </div>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={submitting}
            onClick={() => void handleConfirm(pendingOrder.id)}
          >
            <QrCode size={18} aria-hidden="true" />
            <span>{submitting ? 'Đang xác nhận...' : 'Xác nhận đã thanh toán QR'}</span>
          </button>
        </section>
      )}

      {loading ? (
        <div className={styles.stateBox}>Đang tải danh sách Gói Pro...</div>
      ) : (
        <div className={styles.planGrid}>
          {plans.map((plan) => (
            <article key={plan.id} className={styles.card}>
              <h2 className={styles.statusTitle}>{plan.name}</h2>
              <div className={styles.planPrice}>
                {formatMoney(plan.price)} / {plan.durationDays} ngày
              </div>
              <ul className={styles.benefitList}>
                {plan.benefits.map((b) => (
                  <li key={b} className={styles.benefitItem}>
                    <CheckCircle size={16} aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                disabled={submitting}
                onClick={() => void handleBuy(plan.code)}
              >
                {status?.isPro ? 'Gia hạn gói này' : 'Đăng ký ngay'}
              </button>
            </article>
          ))}
        </div>
      )}

      {orders.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.statusTitle}>Lịch sử đăng ký Gói Pro</h2>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Gói</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th>Hiệu lực đến</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.code}</td>
                  <td>{order.planName}</td>
                  <td>{formatMoney(order.amount)}</td>
                  <td>{PAYMENT_STATUS_LABEL[order.status]}</td>
                  <td>{formatDateVn(order.proEndUtc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
