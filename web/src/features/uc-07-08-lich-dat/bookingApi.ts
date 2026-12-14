import { apiFetch } from '../../lib/apiClient'
import type {
  BookingFilter,
  BookingOrderDetailDto,
  BookingOrderSummaryDto,
  CancelResultDto,
  RefundPreviewDto,
} from './types'

export const bookingApi = {
  list(filter: BookingFilter = 'all'): Promise<BookingOrderSummaryDto[]> {
    return apiFetch<BookingOrderSummaryDto[]>(`/api/my/bookings?filter=${filter}`)
  },

  detail(id: string): Promise<BookingOrderDetailDto> {
    return apiFetch<BookingOrderDetailDto>(`/api/my/bookings/${id}`)
  },

  previewCancel(id: string, itemId?: string): Promise<RefundPreviewDto> {
    const query = itemId ? `?itemId=${encodeURIComponent(itemId)}` : ''
    return apiFetch<RefundPreviewDto>(`/api/my/bookings/${id}/cancel-preview${query}`)
  },

  cancelItem(id: string, itemId: string, reason?: string): Promise<CancelResultDto> {
    return apiFetch<CancelResultDto>(`/api/my/bookings/${id}/items/${itemId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },

  cancelOrder(id: string, reason?: string): Promise<CancelResultDto> {
    return apiFetch<CancelResultDto>(`/api/my/bookings/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },
}
