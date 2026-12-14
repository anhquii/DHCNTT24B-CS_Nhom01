export interface CourtDto {
  id: number
  name: string
  description?: string | null
  isActive?: boolean
}

export interface UpdateCourtRequest {
  name: string
  description: string
  isActive: boolean
}

/** Cấu hình khung giờ & bảng giá chuẩn theo SystemPricingConfig (FR-009). */
export interface SystemPricingConfigDto {
  openHour: number
  closeHour: number
  peakStartHour: number
  peakEndHour: number
  normalPriceFree: number
  peakPriceFree: number
  normalPricePro: number
  peakPricePro: number
  proPlanPrice: number
  proDurationDays: number
}
