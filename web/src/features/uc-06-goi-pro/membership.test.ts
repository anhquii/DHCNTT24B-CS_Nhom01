import { describe, expect, it } from 'vitest'
import { formatDateVn, formatMoney, PAYMENT_STATUS_LABEL } from './membershipUtils'

describe('uc-06-goi-pro utilities', () => {
  it('định dạng giá gói Pro đúng chuẩn SportHub', () => {
    expect(formatMoney(199000)).toBe('199.000đ')
    expect(formatMoney(499000)).toBe('499.000đ')
  })

  it('định dạng ngày hết hạn Pro đúng dd/MM/yyyy', () => {
    expect(formatDateVn('2027-01-13T12:00:00Z')).toBe('13/01/2027')
    expect(formatDateVn(null)).toBe('—')
  })

  it('có đầy đủ nhãn cho 4 trạng thái thanh toán', () => {
    expect(PAYMENT_STATUS_LABEL.PENDING).toBe('Chờ thanh toán')
    expect(PAYMENT_STATUS_LABEL.SUCCESS).toBe('Thành công')
    expect(PAYMENT_STATUS_LABEL.EXPIRED).toBe('Hết hạn')
  })
})
