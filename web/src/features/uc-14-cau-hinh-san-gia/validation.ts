import type { SystemPricingConfigDto } from './types'

export function validatePricingConfig(cfg: SystemPricingConfigDto): string | null {
  if (cfg.openHour < 0 || cfg.closeHour > 24 || cfg.openHour >= cfg.closeHour) {
    return 'Giờ mở cửa phải nhỏ hơn giờ đóng cửa (trong khoảng 0–24).'
  }
  if (cfg.peakStartHour < cfg.openHour || cfg.peakEndHour > cfg.closeHour || cfg.peakStartHour >= cfg.peakEndHour) {
    return 'Khung giờ cao điểm phải nằm trong giờ hoạt động và có giờ bắt đầu < giờ kết thúc.'
  }
  if (
    cfg.normalPriceFree <= 0 ||
    cfg.peakPriceFree <= 0 ||
    cfg.normalPricePro <= 0 ||
    cfg.peakPricePro <= 0 ||
    cfg.proPlanPrice <= 0
  ) {
    return 'Tất cả mức giá phải lớn hơn 0đ.'
  }
  if (cfg.normalPricePro > cfg.normalPriceFree || cfg.peakPricePro > cfg.peakPriceFree) {
    return 'Giá thành viên Pro không được cao hơn giá khách Thường.'
  }
  if (cfg.proDurationDays <= 0) {
    return 'Thời hạn Gói Pro phải lớn hơn 0 ngày.'
  }
  return null
}
