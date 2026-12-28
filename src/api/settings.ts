import { apiRequest } from './client'

type SettingsResponse = {
  success: boolean
  data: { autoApproveReviews: boolean }
}

export function fetchSettings() {
  return apiRequest<SettingsResponse>('/settings')
}

export function updateSettings(payload: { autoApproveReviews: boolean }) {
  return apiRequest<SettingsResponse>('/settings', { method: 'PUT', body: payload })
}
