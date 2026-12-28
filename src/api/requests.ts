import { apiRequest } from './client'

export type AccountRequestStatus =
  | 'pending'
  | 'verification_pending'
  | 'completed'
  | 'dismissed'
  | 'open'
  | ''

export type AccountRequestKind =
  | 'account_deletion'
  | 'location_change'
  | 'payout_request'
  | ''

export type LocationPayload = {
  addressLine1?: string
  addressLine2?: string
  state?: string
  district?: string
  city?: string
  pincode?: string
  landmark?: string
  lat?: number
  lng?: number
}

export type PayoutPayload = {
  amount?: number
  currency?: string
  unpaidBalanceAtRequest?: number
  availableAtRequest?: number
  payoutAccount?: {
    label?: string
    bankLabel?: string
    maskedNumber?: string
    ifsc?: string
    accountHolder?: string
    verified?: boolean
    detailsValid?: boolean
  }
  verificationSentAt?: string | null
  providerResponse?: string | null
  providerRespondedAt?: string | null
}

export type PartnerAccountRequest = {
  id: string
  kind: string
  partnerType: string
  partnerId: string
  status: AccountRequestStatus
  reason: string
  snapshot: {
    technicianId: string
    name: string
    email: string
    phone: string
    profileImageUrl: string
    city: string
    currentAddress?: LocationPayload | null
  }
  payload?: LocationPayload & PayoutPayload
  createdAt?: string
  updatedAt?: string
  resolvedAt?: string | null
  resolvedNote?: string
}

type ListResponse = {
  success: boolean
  data: { items: PartnerAccountRequest[] }
}

export async function fetchAdminRequests(
  status: AccountRequestStatus | '' = 'pending',
  kind: AccountRequestKind = '',
) {
  const query: Record<string, string> = {}
  if (status) query.status = status
  if (kind) query.kind = kind
  return apiRequest<ListResponse>('/admin/requests', {
    query: Object.keys(query).length ? query : undefined,
  })
}

export async function dismissAdminRequest(id: string, note = '') {
  return apiRequest<{ success: boolean; data: PartnerAccountRequest }>(
    `/admin/requests/${id}/dismiss`,
    { method: 'POST', body: { note } },
  )
}

export async function approveAdminRequest(id: string, note = '') {
  return apiRequest<{
    success: boolean
    message: string
    data: {
      request: PartnerAccountRequest
      deleted?: { id: string; technicianId: string; name: string; imagesRemoved: number }
    }
  }>(`/admin/requests/${id}/approve`, {
    method: 'POST',
    body: { note },
  })
}

export async function verifyAdminPayoutTransfer(id: string) {
  return apiRequest<{ success: boolean; message: string; data: PartnerAccountRequest }>(
    `/admin/requests/${id}/verify-transfer`,
    { method: 'POST', body: {} },
  )
}

export async function fetchPayoutWalletContext(id: string) {
  return apiRequest<{
    success: boolean
    data: {
      request: PartnerAccountRequest
      balances: {
        unpaidBalance: number
        availableForPayout: number
        pendingPayout: number
        totalNetEarnings: number
        totalPaid: number
      }
      payoutAccount: PayoutPayload['payoutAccount'] | null
      provider: {
        id: string
        technicianId: string
        name: string
        phone: string
        email: string
      } | null
    }
  }>(`/admin/requests/${id}/wallet-context`)
}

export async function fetchPartnerPaymentHistory(
  technicianId: string,
  query: Record<string, string> = {},
) {
  return apiRequest<{
    success: boolean
    data: {
      provider: { id: string; technicianId: string; name: string }
      summary: {
        unpaidBalance: number
        availableForPayout: number
        pendingPayout: number
        totalNetEarnings: number
        totalPaid: number
      }
      payoutAccount: PayoutPayload['payoutAccount'] | null
      items: PartnerAccountRequest[]
      page: number
      total: number
      hasMore: boolean
    }
  }>(`/admin/technicians/${technicianId}/payment-history`, { query })
}
