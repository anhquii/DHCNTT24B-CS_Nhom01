import { describe, expect, it } from 'vitest'
import { addDaysIso, formatDateVn, formatMoney, hasAlternateHourGap, slotKey } from './format'

describe('uc-03-lich-san utilities', () => {
  it('định dạng tiền tệ đúng chuẩn 120.000đ', () => {
    expect(formatMoney(120000)).toBe('120.000đ')
    expect(formatMoney(0)).toBe('0đ')
    expect(formatMoney(1500000)).toBe('1.500.000đ')
  })

  it('chặn đặt xen kẽ bỏ trống 1 giờ trên cùng một sân (BR-006)', () => {
    const slots = [
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-14', hour: 9, price: 80000 },
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-14', hour: 11, price: 80000 },
    ]
    expect(hasAlternateHourGap(slots, 1)).toBe(true)
    expect(hasAlternateHourGap(slots, 2)).toBe(false)
  })

  it('cho phép đặt liên tiếp hoặc cách nhau từ 2 giờ trống trở lên', () => {
    const consecutive = [
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-14', hour: 9, price: 80000 },
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-14', hour: 10, price: 80000 },
    ]
    const wideGap = [
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-14', hour: 9, price: 80000 },
      { courtId: 1, courtName: 'Sân 1', date: '2026-12-14', hour: 12, price: 80000 },
    ]
    expect(hasAlternateHourGap(consecutive, 1)).toBe(false)
    expect(hasAlternateHourGap(wideGap, 1)).toBe(false)
  })

  it('cộng ngày và định dạng ngày dd/MM/yyyy chính xác', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01')
    expect(formatDateVn('2026-12-14')).toBe('14/12/2026')
    expect(slotKey(3, 18)).toBe('3-18')
  })
})
