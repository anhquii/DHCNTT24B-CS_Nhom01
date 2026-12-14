export type BookingItemStatus =
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED_BY_USER'
  | 'CANCELLED_BY_OWNER'
  | 'NO_SHOW_CANCELLED'

export type BookingStatus = BookingItemStatus
export type BookingFilter = 'all' | 'upcoming' | 'history'

export interface BookingItemDto {
  id: string
  courtId: number
  courtName: string
  date: string
  startHour: number
  endHour: number
  price: number
  paidAmount: number
  status: BookingItemStatus
  refundAmount: number
  cancelledAtUtc: string | null
  canCancel: boolean
}

export interface BookingOrderSummaryDto {
  id: string
  code: string
  status: BookingStatus
  totalAmount: number
  paidAmount: number
  refundedAmount: number
  createdAtUtc: string
  firstDate: string | null
  courtCount: number
  slotCount: number
}

export interface BookingOrderDetailDto {
  id: string
  code: string
  status: BookingStatus
  totalAmount: number
  paidAmount: number
  refundedAmount: number
  checkInCode: string | null
  checkInQrContent: string | null
  createdAtUtc: string
  paidAtUtc: string | null
  items: BookingItemDto[]
}

export interface RefundPreviewDto {
  allowed: boolean
  paidAmount: number
  refundAmount: number
  retainedAmount: number
  refundPercent: number
  message: string
  errorCode: string | null
}

export interface CancelResultDto {
  order: BookingOrderDetailDto
  refund: RefundPreviewDto
}
