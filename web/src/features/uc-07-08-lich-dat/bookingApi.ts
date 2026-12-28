import { request } from '../../lib/client';
import type {
  BookingItemDto,
  BookingItemStatus,
  BookingOrderDetailDto,
  BookingOrderSummaryDto,
  BookingStatus,
  CancelResultDto,
  RefundPreviewDto,
} from '../../lib/types';

export type BookingFilter = 'all' | 'upcoming' | 'history';

export interface PagedBookingsDto {
  items: BookingOrderSummaryDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

interface BackendBookingItemDto {
  id: string;
  courtId: number;
  courtName: string;
  startTime: string;
  endTime: string;
  itemStatus: string;
  subtotal: number;
  paidAmount: number;
  refundedAmount: number;
  remainingAmount: number;
  cancelledAt: string | null;
  canCancelOnline: boolean;
  estimatedRefundAmount: number;
  slots: { slotHour: number; appliedUnitPrice: number; isActiveSlot: boolean }[];
}

interface BackendBookingSummaryDto {
  id: string;
  playDate: string;
  derivedStatus: string;
  checkInCode: string;
  qrPayload: string | null;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  createdAt: string;
  items: BackendBookingItemDto[];
}

interface BackendPagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

interface BackendCancelPreviewDto {
  orderId: string;
  totalPaidAmount: number;
  totalEstimatedRefund: number;
  totalRetainedAmount: number;
}

interface BackendCancelResultDto {
  orderId: string;
  cancelledItemIds: string[];
  totalRefundedAmount: number;
  activeRemainingAmount: number;
  derivedOrderStatus: string;
  isCodeActive: boolean;
}

function mapBookingItem(item: BackendBookingItemDto, playDate: string): BookingItemDto {
  const hours = item.slots.map((s) => s.slotHour).sort((a, b) => a - b);
  const startHour = hours.length > 0 ? hours[0] : new Date(item.startTime).getHours();
  const endHour = hours.length > 0 ? hours[hours.length - 1] + 1 : new Date(item.endTime).getHours();
  return {
    id: item.id,
    courtId: item.courtId,
    courtName: item.courtName,
    date: playDate,
    startHour,
    endHour,
    price: item.subtotal,
    paidAmount: item.paidAmount,
    status: item.itemStatus as BookingItemStatus,
    refundAmount: item.refundedAmount,
    cancelledAtUtc: item.cancelledAt,
    canCancel: item.canCancelOnline,
  };
}

function mapBookingDetail(raw: BackendBookingSummaryDto): BookingOrderDetailDto {
  return {
    id: raw.id,
    code: raw.checkInCode || raw.id.slice(0, 8).toUpperCase(),
    status: raw.derivedStatus as BookingStatus,
    totalAmount: raw.totalAmount,
    paidAmount: raw.paidAmount,
    refundedAmount: raw.refundedAmount,
    checkInCode: raw.checkInCode,
    checkInQrContent: raw.qrPayload,
    createdAtUtc: raw.createdAt,
    paidAtUtc: raw.paidAmount > 0 ? raw.createdAt : null,
    items: raw.items.map((it) => mapBookingItem(it, raw.playDate)),
  };
}

export const bookingApi = {
  list: async (filter: BookingFilter = 'all', page = 1, pageSize = 10): Promise<PagedBookingsDto> => {
    const paged = await request<BackendPagedResult<BackendBookingSummaryDto>>(
      `/bookings/me?page=${page}&pageSize=${pageSize}`
    );
    const all: BookingOrderSummaryDto[] = paged.items.map((o) => ({
      id: o.id,
      code: o.checkInCode || o.id.slice(0, 8).toUpperCase(),
      status: o.derivedStatus as BookingStatus,
      totalAmount: o.totalAmount,
      paidAmount: o.paidAmount,
      refundedAmount: o.refundedAmount,
      createdAtUtc: o.createdAt,
      firstDate: o.playDate,
      courtCount: new Set(o.items.map((i) => i.courtId)).size,
      slotCount: o.items.reduce((sum, i) => sum + i.slots.length, 0),
    }));
    const items =
      filter === 'upcoming'
        ? all.filter((o) => o.status === 'CONFIRMED' || o.status === 'CHECKED_IN')
        : filter === 'history'
          ? all.filter((o) => o.status !== 'CONFIRMED' && o.status !== 'CHECKED_IN')
          : all;
    return {
      items,
      page: paged.page,
      pageSize: paged.pageSize,
      totalCount: paged.totalCount,
      totalPages: Math.max(1, Math.ceil(paged.totalCount / paged.pageSize)),
    };
  },

  detail: async (id: string): Promise<BookingOrderDetailDto> =>
    mapBookingDetail(await request<BackendBookingSummaryDto>(`/bookings/me/${id}`)),

  preview: async (id: string, itemId?: string): Promise<RefundPreviewDto> => {
    const qs = itemId ? `?itemId=${encodeURIComponent(itemId)}` : '';
    const res = await request<BackendCancelPreviewDto>(`/bookings/me/${id}/cancel-preview${qs}`);
    const pct = res.totalPaidAmount > 0 ? Math.round((res.totalEstimatedRefund / res.totalPaidAmount) * 100) : 0;
    return {
      allowed: true,
      paidAmount: res.totalPaidAmount,
      refundAmount: res.totalEstimatedRefund,
      retainedAmount: res.totalRetainedAmount,
      refundPercent: pct,
      message: `Dự kiến hoàn ${res.totalEstimatedRefund.toLocaleString('vi-VN')}đ (${pct}%).`,
      errorCode: null,
    };
  },

  cancelItem: async (id: string, itemId: string, _reason?: string): Promise<CancelResultDto> => {
    const res = await request<BackendCancelResultDto>(`/bookings/me/${id}/items/${itemId}/cancel`, {
      method: 'POST',
    });
    const detail = mapBookingDetail(await request<BackendBookingSummaryDto>(`/bookings/me/${id}`));
    return {
      order: detail,
      refund: {
        allowed: true,
        paidAmount: detail.paidAmount,
        refundAmount: res.totalRefundedAmount,
        retainedAmount: Math.max(0, detail.paidAmount - res.totalRefundedAmount),
        refundPercent: detail.paidAmount > 0 ? Math.round((res.totalRefundedAmount / detail.paidAmount) * 100) : 0,
        message: 'Đã hủy hạng mục thành công.',
        errorCode: null,
      },
    };
  },

  cancelOrder: async (id: string, _reason?: string): Promise<CancelResultDto> => {
    const res = await request<BackendCancelResultDto>(`/bookings/me/${id}/cancel`, {
      method: 'POST',
    });
    const detail = mapBookingDetail(await request<BackendBookingSummaryDto>(`/bookings/me/${id}`));
    return {
      order: detail,
      refund: {
        allowed: true,
        paidAmount: detail.paidAmount,
        refundAmount: res.totalRefundedAmount,
        retainedAmount: Math.max(0, detail.paidAmount - res.totalRefundedAmount),
        refundPercent: detail.paidAmount > 0 ? Math.round((res.totalRefundedAmount / detail.paidAmount) * 100) : 0,
        message: 'Đã hủy đơn đặt sân thành công.',
        errorCode: null,
      },
    };
  },
};
