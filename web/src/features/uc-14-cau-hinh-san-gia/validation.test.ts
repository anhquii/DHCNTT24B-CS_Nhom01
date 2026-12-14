import { describe, expect, it } from 'vitest'
import type { SystemPricingConfigDto } from './types'
import { validatePricingConfig } from './validation'

const VALID_CFG: SystemPricingConfigDto = {
  openHour: 5,
  closeHour: 22,
  peakStartHour: 17,
  peakEndHour: 21,
  normalPriceFree: 80000,
  peakPriceFree: 120000,
  normalPricePro: 70000,
  peakPricePro: 100000,
  proPlanPrice: 199000,
  proDurationDays: 30,
}

describe('uc-14-cau-hinh-san-gia validation', () => {
  it('chấp nhận cấu hình hợp lệ', () => {
    expect(validatePricingConfig(VALID_CFG)).toBeNull()
  })

  it('báo lỗi khi giờ mở cửa >= giờ đóng cửa', () => {
    expect(validatePricingConfig({ ...VALID_CFG, openHour: 22, closeHour: 20 })).not.toBeNull()
  })

  it('báo lỗi khi giá Pro cao hơn giá Thường', () => {
    expect(validatePricingConfig({ ...VALID_CFG, peakPricePro: 150000 })).not.toBeNull()
  })
})
