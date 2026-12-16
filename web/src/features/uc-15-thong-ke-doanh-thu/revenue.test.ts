import { describe, expect, it } from 'vitest'
import { formatDateVn, formatMoney, sumThreeSources } from './revenueUtils'

describe('uc-15-thong-ke-doanh-thu utilities', () => {
  it('cộng chính xác 03 nguồn doanh thu theo FR-014', () => {
    const total = sumThreeSources({
      completedBookingRevenue: 1200000,
      retainedDepositRevenue: 150000,
      membershipRevenue: 398000,
    })
    expect(total).toBe(1748000)
  })

  it('định dạng tiền và ngày chuẩn Việt Nam', () => {
    expect(formatMoney(1748000)).toBe('1.748.000đ')
    expect(formatDateVn('2026-12-14')).toBe('14/12/2026')
  })
})
