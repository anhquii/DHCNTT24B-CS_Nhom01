import { useEffect, useState, type FormEvent } from 'react'
import { FloppyDisk } from '@phosphor-icons/react'
import { ApiError } from '../../lib/apiClient'
import { ownerConfigApi } from './ownerConfigApi'
import styles from './OwnerConfigPage.module.css'
import type { CourtDto, SystemPricingConfigDto } from './types'
import { validatePricingConfig } from './validation'

export function OwnerConfigPage() {
  const [courts, setCourts] = useState<CourtDto[]>([])
  const [config, setConfig] = useState<SystemPricingConfigDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [courtList, pricingCfg] = await Promise.all([
          ownerConfigApi.courts(),
          ownerConfigApi.pricingConfig(),
        ])
        if (!cancelled) {
          setCourts(courtList)
          setConfig(pricingCfg)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Không thể tải cấu hình sân và giá.')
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

  const updateCourtLocal = (id: number, patch: Partial<CourtDto>) => {
    setCourts((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }

  const handleSaveCourt = async (court: CourtDto) => {
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await ownerConfigApi.updateCourt(court.id, {
        name: court.name.trim(),
        description: (court.description ?? '').trim(),
        isActive: court.isActive ?? true,
      })
      setCourts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setNotice(`Đã lưu cấu hình ${updated.name}.`)
    } catch (err) {
      setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Lưu thông tin sân thất bại.')
    } finally {
      setSaving(false)
    }
  }

  const handleSavePricing = async (e: FormEvent) => {
    e.preventDefault()
    if (!config) return
    const validationMsg = validatePricingConfig(config)
    if (validationMsg) {
      setError(validationMsg)
      return
    }
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await ownerConfigApi.updatePricingConfig(config)
      setConfig(updated)
      setNotice('Đã cập nhật cấu hình khung giờ và bảng giá thành công.')
    } catch (err) {
      setError(err instanceof ApiError ? `[${err.code}] ${err.message}` : 'Lưu cấu hình bảng giá thất bại.')
    } finally {
      setSaving(false)
    }
  }

  const setNum = (field: keyof SystemPricingConfigDto, value: string) => {
    setConfig((prev) => (prev ? { ...prev, [field]: Number(value) || 0 } : prev))
  }

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Cấu hình sân &amp; giá</h1>
        <p className={styles.subtitle}>Quản lý thông tin 06 sân cầu lông, khung giờ hoạt động, giá giờ thường/cao điểm và Gói Pro.</p>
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

      {loading ? (
        <div className={styles.stateBox}>Đang tải cấu hình hệ thống...</div>
      ) : (
        <>
          {config && (
            <form className={styles.card} onSubmit={(e) => void handleSavePricing(e)}>
              <h2 className={styles.sectionTitle}>Khung giờ &amp; Bảng giá</h2>
              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span className={styles.label}>Giờ mở cửa</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.openHour}
                    onChange={(e) => setNum('openHour', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Giờ đóng cửa</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.closeHour}
                    onChange={(e) => setNum('closeHour', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Bắt đầu giờ cao điểm</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.peakStartHour}
                    onChange={(e) => setNum('peakStartHour', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Kết thúc giờ cao điểm</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.peakEndHour}
                    onChange={(e) => setNum('peakEndHour', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Giá thường — Khách Thường (đ)</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.normalPriceFree}
                    onChange={(e) => setNum('normalPriceFree', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Giá cao điểm — Khách Thường (đ)</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.peakPriceFree}
                    onChange={(e) => setNum('peakPriceFree', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Giá thường — Thành viên Pro (đ)</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.normalPricePro}
                    onChange={(e) => setNum('normalPricePro', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Giá cao điểm — Thành viên Pro (đ)</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.peakPricePro}
                    onChange={(e) => setNum('peakPricePro', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Giá Gói Pro (đ)</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.proPlanPrice}
                    onChange={(e) => setNum('proPlanPrice', e.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Thời hạn Gói Pro (ngày)</span>
                  <input
                    type="number"
                    className={styles.input}
                    value={config.proDurationDays}
                    onChange={(e) => setNum('proDurationDays', e.target.value)}
                  />
                </label>
              </div>
              <div>
                <button type="submit" className={styles.btn} disabled={saving}>
                  <FloppyDisk size={16} aria-hidden="true" />
                  <span>{saving ? 'Đang lưu...' : 'Lưu cấu hình bảng giá'}</span>
                </button>
              </div>
            </form>
          )}

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>Danh sách sân</h2>
            <div className={styles.courtList}>
              {courts.map((court) => (
                <div key={court.id} className={styles.courtRow}>
                  <input
                    type="text"
                    aria-label={`Tên sân ${court.id}`}
                    className={styles.input}
                    value={court.name}
                    onChange={(e) => updateCourtLocal(court.id, { name: e.target.value })}
                  />
                  <input
                    type="text"
                    aria-label={`Mô tả sân ${court.id}`}
                    className={styles.input}
                    placeholder="Mô tả mặt sân, ánh sáng..."
                    value={court.description ?? ''}
                    onChange={(e) => updateCourtLocal(court.id, { description: e.target.value })}
                  />
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={court.isActive ?? true}
                      onChange={(e) => updateCourtLocal(court.id, { isActive: e.target.checked })}
                    />
                    <span>Hoạt động</span>
                  </label>
                  <button
                    type="button"
                    className={styles.btn}
                    disabled={saving}
                    onClick={() => void handleSaveCourt(court)}
                  >
                    <FloppyDisk size={16} aria-hidden="true" />
                    <span>Lưu</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
