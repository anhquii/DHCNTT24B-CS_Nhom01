import { request } from '../../lib/client';

export type WalletTransactionType = 'REFUND_CREDIT' | 'PRO_PAYMENT' | 'BOOKING_PAYMENT';

export interface WalletTransactionDto {
  id: string;
  type: WalletTransactionType | string;
  amount: number;
  balanceAfter: number;
  referenceId: string | null;
  note: string;
  createdAt: string;
}

export interface WalletSummaryDto {
  balance: number;
  transactions: WalletTransactionDto[];
}

export const walletApi = {
  getMyWallet: () => request<WalletSummaryDto>('/wallet/me'),
};
