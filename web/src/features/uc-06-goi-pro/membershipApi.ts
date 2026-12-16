import { apiFetch } from '../../lib/apiClient'
import type { MembershipOrderDto, MembershipPlanDto, MembershipStatusDto } from './types'

export const membershipApi = {
  plans(): Promise<MembershipPlanDto[]> {
    return apiFetch<MembershipPlanDto[]>('/api/memberships/plans')
  },

  myStatus(): Promise<MembershipStatusDto> {
    return apiFetch<MembershipStatusDto>('/api/memberships/me')
  },

  myOrders(): Promise<MembershipOrderDto[]> {
    return apiFetch<MembershipOrderDto[]>('/api/memberships/orders')
  },

  createOrder(planCode: string): Promise<MembershipOrderDto> {
    return apiFetch<MembershipOrderDto>('/api/memberships/orders', {
      method: 'POST',
      body: JSON.stringify({ planCode }),
    })
  },

  confirmOrder(id: string): Promise<MembershipOrderDto> {
    return apiFetch<MembershipOrderDto>(`/api/memberships/orders/${id}/confirm`, {
      method: 'POST',
    })
  },
}
