export type Role = 'CUSTOMER' | 'OWNER'
export type Tier = 'REGULAR' | 'PRO'

/** 04 trạng thái ô giờ (BR-007): PAST, AVAILABLE, BOOKED và trạng thái chọn cục bộ. */
export type SlotStatus = 'AVAILABLE' | 'BOOKED' | 'PAST'

/** Dòng phụ hiển thị trên ô Đỏ ở màn Điều phối Chủ sân (docs 05 mục 3). */
export type DispatchSubStatus = 'WAITING_CHECKIN' | 'CHECKED_IN' | 'UNPAID'

export interface CourtDto {
  id: number
  name: string
  description?: string | null
  isActive?: boolean
}

export interface PriceRuleDto {
  id: number
  name: string
  startHour: number
  endHour: number
  isPeak: boolean
  regularPrice: number
  proPrice: number
}

export interface SlotDto {
  hour: number
  label: string
  status: SlotStatus
  price: number
  isPeak: boolean
  /** True nếu khung giờ đang diễn ra (D-01: Chủ sân đặt được tại quầy). */
  isOngoing?: boolean
  dispatchSubStatus?: DispatchSubStatus
}

export interface CourtScheduleDto {
  courtId: number
  courtName: string
  slots: SlotDto[]
}

export interface ScheduleDto {
  date: string
  tier: Tier
  openHour: number
  closeHour: number
  courts: CourtScheduleDto[]
}

export interface SelectedSlot {
  courtId: number
  courtName: string
  date: string
  hour: number
  price: number
}
