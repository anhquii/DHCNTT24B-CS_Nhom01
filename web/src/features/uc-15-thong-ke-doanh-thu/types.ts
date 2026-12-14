export interface DailyRevenuePointDto {
  date: string
  bookingRevenue: number
  retainedDepositRevenue: number
  membershipRevenue: number
  refundAmount: number
  netRevenue: number
  bookedHours: number
}

export interface CourtRevenueBreakdownDto {
  courtId: number
  courtName: string
  bookedHours: number
  occupancyPercent: number
  grossRevenue: number
  refundAmount: number
  netRevenue: number
}

/** Báo cáo thống kê chuẩn 03 nguồn doanh thu theo FR-014 & BRQ-010. */
export interface OwnerRevenueReportDto {
  fromDate: string
  toDate: string
  /** Nguồn 1: Doanh thu ca chơi hoàn tất */
  completedBookingRevenue: number
  /** Nguồn 2: Tiền cọc giữ lại từ hủy / quá hạn */
  retainedDepositRevenue: number
  /** Nguồn 3: Doanh thu phí Gói Pro */
  membershipRevenue: number
  grossBookingRevenue: number
  totalRefundAmount: number
  netRevenue: number
  totalOrders: number
  completedItems: number
  cancelledItems: number
  noShowItems: number
  cancelledOrders: number
  totalBookedHours: number
  dailySeries: DailyRevenuePointDto[]
  courtBreakdown: CourtRevenueBreakdownDto[]
}
