import { apiRequest } from './client'

export const audienceLabels = {
  CUSTOMER_MEMBER: 'Customers · Signed in',
  CUSTOMER_GUEST: 'Customers · Guests',
  TECHNICIAN_MEMBER: 'Technicians · Signed in',
  TECHNICIAN_GUEST: 'Technicians · Guests',
} as const
export type Segment = keyof typeof audienceLabels
export type AudienceCounts = Record<Segment, number>
export type PartnerDestination = 'home' | 'bookings' | 'wallet' | 'earnings' | 'profile'

type Recipients = {
  audience: Segment[]
  partnerDestination: PartnerDestination
}

export function fetchAudienceCounts() {
  return apiRequest<{ success: boolean; data: AudienceCounts }>('/admin/broadcasts/audience')
}

export type BroadcastStatus =
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'sending'
  | 'completed'
  | 'failed'
  | 'cancelled'

export type BroadcastSchedule = {
  scheduledAt?: string | null
  frequency?: 'daily' | 'weekly' | 'monthly' | ''
  timeOfDay?: string
  weekdays?: number[]
  dayOfMonth?: number | null
  startDate?: string
  endMode?: 'date' | 'occurrences' | 'none' | ''
  endDate?: string
  maxOccurrences?: number | null
}

export type Broadcast = Recipients & {
  id: string
  title: string
  description: string
  imageUrl: string
  imagePublicId: string
  thumbnailUrl: string
  thumbnailPublicId: string
  showExpandedImage: boolean
  clickDestination: 'home' | 'categories' | 'orders' | 'services' | 'cart' | 'profile' | 'wishlist'
  clickTargetType: 'section' | 'product' | 'service'
  clickTargetId: string
  clickTargetLabel: string
  type: 'instant' | 'scheduled' | 'recurring'
  timezone: string
  schedule: BroadcastSchedule
  status: BroadcastStatus
  nextRunAt: string | null
  lastRunAt: string | null
  occurrenceCount: number
  deliverySummary: {
    runs?: number
    targeted?: number
    fcmAccepted?: number
    failed?: number
    invalidTokens?: number
    opened?: number
  }
  lastError: string
  createdAt: string
  updatedAt: string
}

export type BroadcastInput = Recipients & {
  title: string
  description: string
  imageUrl?: string
  imagePublicId?: string
  thumbnailUrl: string
  thumbnailPublicId: string
  showExpandedImage: boolean
  clickDestination: Broadcast['clickDestination']
  clickTargetType: Broadcast['clickTargetType']
  clickTargetId?: string
  type: Broadcast['type']
  timezone: string
  schedule?: {
    date?: string
    time?: string
    frequency?: string
    weekdays?: number[]
    dayOfMonth?: number
    startDate?: string
    endMode?: string
    endDate?: string
    maxOccurrences?: number
  }
}

export type BroadcastRun = Recipients & {
  id: string
  broadcastId: string
  title: string
  broadcastType: Broadcast['type']
  frequency: string
  timezone: string
  clickTargetType: Broadcast['clickTargetType']
  clickTargetId: string
  clickTargetLabel: string
  clickDestination: Broadcast['clickDestination']
  manualRepeat: boolean
  scheduledFor: string
  startedAt: string | null
  completedAt: string | null
  status: 'queued' | 'sending' | 'sent' | 'partial' | 'failed' | 'cancelled'
  targeted: number
  fcmAccepted: number
  failed: number
  invalidTokens: number
  opened: number
  failureSummary: string
}

type Paged<T> = {
  success: boolean
  data: { items: T[]; page: number; limit: number; total: number }
}

export function fetchBroadcasts(page = 1) {
  return apiRequest<Paged<Broadcast>>('/admin/broadcasts', { query: { page, limit: 50 } })
}

export function createBroadcast(input: BroadcastInput) {
  return apiRequest<{ success: boolean; data: Broadcast }>('/admin/broadcasts', {
    method: 'POST',
    body: input,
  })
}

export function updateBroadcast(id: string, input: BroadcastInput) {
  return apiRequest<{ success: boolean; data: Broadcast }>(`/admin/broadcasts/${id}`, {
    method: 'PUT',
    body: input,
  })
}

export function updateBroadcastContent(id: string, input: BroadcastInput) {
  return apiRequest<{ success: boolean; data: Broadcast }>(`/admin/broadcasts/${id}/content`, {
    method: 'PATCH',
    body: input,
  })
}

export function repeatBroadcast(id: string, input: BroadcastInput) {
  return apiRequest<{ success: boolean; data: Broadcast }>(`/admin/broadcasts/${id}/repeat`, {
    method: 'POST',
    body: input,
  })
}

export function deleteBroadcast(id: string) {
  return apiRequest<{ success: boolean; data: { id: string; deleted: boolean; hadOwnedImage: boolean; imageDeleted: boolean; imageShared: boolean } }>(
    `/admin/broadcasts/${id}`,
    { method: 'DELETE' },
  )
}

export function changeBroadcastState(id: string, action: 'pause' | 'resume' | 'cancel') {
  return apiRequest<{ success: boolean; data: Broadcast }>(
    `/admin/broadcasts/${id}/${action}`,
    { method: 'POST' },
  )
}

export function fetchBroadcastHistory(params: {
  page?: number
  search?: string
  from?: string
  to?: string
  targetType?: 'product' | 'service'
  targetId?: string
}) {
  return apiRequest<Paged<BroadcastRun>>('/admin/broadcasts/history', {
    query: { ...params, limit: 25 },
  })
}

export function fetchBroadcastHistoryTargets(type: 'product' | 'service') {
  return apiRequest<{
    success: boolean
    data: { items: Array<{ id: string; label: string; lastRunAt: string }> }
  }>('/admin/broadcasts/history/targets', { query: { type, limit: 200 } })
}
