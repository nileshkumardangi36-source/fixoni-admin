import { apiRequest } from './client'

export type AdminBookingListItem = {
  bookingId: string
  requestId: string
  customer: { id: string; name: string; phone: string; email: string } | null
  serviceName: string
  fulfillmentType: string | null
  fulfillmentLabel: string
  provider: { id: string; name: string } | null
  bookingStatus: string
  bookingStatusRaw: string
  paymentStatus: string
  paymentStatusRaw: string
  amount: number
  currency: string
  scheduleMode: string
  preferredStartAt?: string | null
  createdAt?: string
}

export type AdminBookingDetail = {
  selection?: string
  dispatch?: Array<{ id: string; provider: string; sentAt: string; deadlineAt: string; respondedAt?: string; status: string }>
  bookingId: string
  requestId: string
  serviceName: string
  fulfillmentType: string | null
  fulfillmentLabel: string
  bookingStatus: string
  assignmentPhase: string
  statusSummary: string
  createdAt?: string
  schedule?: {
    mode?: string
    preferredStartAt?: string | null
  } | null
  customer: {
    id: string
    name: string
    phone: string
    email: string
    avatarUrl: string
  } | null
  provider: {
    id: string | null
    name: string
    phone?: string
    email?: string
    photoUrl?: string
    assignmentState: string
  }
  location: {
    line1: string
    line2: string
    landmark: string
    city: string
    district: string
    state: string
    pincode: string
    lat: number | null
    lng: number | null
    label: string
  }
  payment: {
    status: string
    statusRaw: string
    amount: number
    currency: string
    gateway: string
    orderId: string
    paymentId: string
    paidAt: string | null
    expiresAt: string | null
    failureReason: string
  }
  timeline: Array<{ id: string; at: string | null; label: string; category: string }>
  steps: Array<{
    key: string
    label: string
    state: string
    at: string | null
    description: string
  }>
  fulfillmentStatus: string | null
  headline: string
  subheadline: string
}

type ListResponse = {
  success: boolean
  data: {
    items: AdminBookingListItem[]
    page: number
    limit: number
    total: number
    summary: {
      total: number
      paymentPending: number
      searching: number
      active: number
    }
  }
}

type DetailResponse = {
  success: boolean
  data: AdminBookingDetail
}

export async function fetchAdminBookings(params: {
  q?: string
  status?: string
  paymentStatus?: string
  fulfillmentType?: string
  from?: string
  to?: string
  page?: number
  limit?: number
}) {
  return apiRequest<ListResponse>('/admin/bookings', {
    query: {
      q: params.q || undefined,
      status: params.status || undefined,
      paymentStatus: params.paymentStatus || undefined,
      fulfillmentType: params.fulfillmentType || undefined,
      from: params.from || undefined,
      to: params.to || undefined,
      page: params.page,
      limit: params.limit,
    },
  })
}

export async function fetchAdminBooking(bookingId: string) {
  return apiRequest<DetailResponse>(`/admin/bookings/${bookingId}`)
}
