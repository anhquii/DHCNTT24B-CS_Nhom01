import { request } from '../../lib/client';
import type { CourtSelectionInput } from '../uc-04-dat-san/onlineBookingApi';

export interface BookingPaymentPayload {
  playDate: string;
  items: CourtSelectionInput[];
  payInFull: boolean;
}

export interface BookingQrDto {
  qrReference: string;
  amount: number;
  totalAmount: number;
  qrContent: string;
}

export interface BookingReceiptDto {
  orderId: string;
  checkInCode: string;
  qrPayload: string;
  paidAmount: number;
  remainingAmount: number;
  qrReference: string;
}

export const bookingPaymentApi = {
  /** Sinh mã QR thanh toán mô phỏng (POST /api/payments/booking/qr). Chưa khóa sân (BR-007). */
  createQr: (payload: BookingPaymentPayload) =>
    request<BookingQrDto>('/payments/booking/qr', {
      method: 'POST',
      json: payload,
    }),

  /** Xác nhận đã quét mã QR: tạo đơn, khóa ô giờ và cấp Mã 6 số + QR nhận sân (POST /api/payments/booking/qr/{qrReference}/confirm). */
  confirmQr: (qrReference: string, payload: BookingPaymentPayload) =>
    request<BookingReceiptDto>(`/payments/booking/qr/${encodeURIComponent(qrReference)}/confirm`, {
      method: 'POST',
      json: payload,
    }),
};
