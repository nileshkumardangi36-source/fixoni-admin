import { apiRequest } from './client'

type OverviewResponse = {
  success: boolean
  data: {
    windowDays: number
    since: string
    generatedAt: string
    summary: {
      bookingsInWindow: number
      openAbuseSignals: number
      outboxBacklog: number
      xpAwarded: number
      xpTransactions: number
    }
    bookingsByStatus: Array<{ key: string; count: number }>
    dispatchByEventType: Array<{ key: string; count: number }>
    lifecycleByEventType: Array<{ key: string; count: number }>
    outboxByStatus: Array<{ key: string; count: number }>
    openAbuseBySeverity: Array<{ key: string; count: number }>
    topAdminActions: Array<{ key: string; count: number }>
  }
}

type ListResponse<T> = {
  success: boolean
  data: { items: T[] }
}

export type AdminAuditRow = {
  id: string
  action: string
  actorLabel: string
  resourceType: string
  resourceId: string
  success: boolean
  createdAt?: string
}

export type AbuseSignalRow = {
  id: string
  signalType: string
  severity: string
  reason: string
  status: string
  ip: string
  createdAt?: string
}

export function fetchSecurityOverview(days = 7) {
  return apiRequest<OverviewResponse>('/admin/security/overview', {
    query: { days },
  })
}

export function fetchAuditLogs(limit = 50) {
  return apiRequest<ListResponse<AdminAuditRow>>('/admin/security/audit-logs', {
    query: { limit },
  })
}

export function fetchAbuseSignals(status = 'open', limit = 50) {
  return apiRequest<ListResponse<AbuseSignalRow>>('/admin/security/abuse-signals', {
    query: { status, limit },
  })
}

export function reviewAbuseSignal(id: string, status: string) {
  return apiRequest<{ success: boolean; data: AbuseSignalRow }>(
    `/admin/security/abuse-signals/${id}/review`,
    { method: 'POST', body: { status } },
  )
}
