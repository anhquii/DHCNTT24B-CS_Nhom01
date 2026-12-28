import { request } from '../../lib/client';
import type { OwnerRevenueReportDto } from '../../lib/types';

export const revenueApi = {
  revenue: (fromDate: string, toDate: string) =>
    request<OwnerRevenueReportDto>(`/owner/revenue?from=${fromDate}&to=${toDate}`),
};
