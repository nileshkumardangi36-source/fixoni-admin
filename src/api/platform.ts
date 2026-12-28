import { apiRequest } from './client'
import type { PlatformSettings } from '../types'

type PlatformResponse = {
  success: boolean
  data: PlatformSettings
  message?: string
}

export function fetchPlatformSettings() {
  return apiRequest<PlatformResponse>('/admin/platform')
}

export function updatePlatformSettings(payload: Partial<{
  providerDispatch: PlatformSettings['providerDispatch']
  deliveryDispatch: PlatformSettings['deliveryDispatch']
  reliability: PlatformSettings['reliability']
  fees: PlatformSettings['fees']
  gamification: PlatformSettings['gamification']
}>) {
  return apiRequest<PlatformResponse>('/admin/platform', {
    method: 'PUT',
    body: payload,
  })
}
