export type Tier = 'REGULAR' | 'PRO'
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED'

export interface MembershipPlanDto {
  id: number
  code: string
  name: string
  price: number
  durationDays: number
  benefits: string[]
}

export interface MembershipStatusDto {
  tier: Tier
  isPro: boolean
  proExpiresAtUtc: string | null
  remainingDays: number
}

export interface MembershipOrderDto {
  id: string
  code: string
  planName: string
  amount: number
  status: PaymentStatus
  qrContent: string | null
  createdAtUtc: string
  expiresAtUtc: string
  paidAtUtc: string | null
  proStartUtc: string | null
  proEndUtc: string | null
}
