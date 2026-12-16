import { describe, expect, it } from 'vitest'
import { BOOKING_STATUS_META, computeRemainingAmount, formatDateVn, formatMoney } from './bookingUtils'

describe('uc-07-08-lich-dat utilities', () => {
  it('định dạng tiền và ngày chuẩn Việt Nam', () => {
    expect(formatMoney(240000)).toBe('240.000đ')
    expect(formatDateVn('2026-12-18T00:00:00Z')).toBe('18/12/2026')
    expect(formatDateVn(null)).toBe('—')
  })

  it('tính tiền còn thu tại quầy không âm', () => {
    expect(computeRemainingAmount(200000, 100000)).toBe(100000)
    expect(computeRemainingAmount(200000, 200000)).toBe(0)
    expect(computeRemainingAmount(100000, 150000)).toBe(0)
  })

  it('có đủ nhãn cho 6 trạng thái đơn theo BR-012', () => {
    expect(Object.keys(BOOKING_STATUS_META)).toHaveLength(6)
    expect(BOOKING_STATUS_META.CONFIRMED.label).toBe('Đã xác nhận')
    expect(BOOKING_STATUS_META.NO_SHOW_CANCELLED.label).toBe('Hủy do quá giờ')
  })
})
