import { apiRequest } from './client'
import type { AdditionalCharge, AdditionalChargeInput } from '../types'

type ListResponse = { success: boolean; data: { items: AdditionalCharge[] } }
type ItemResponse = { success: boolean; data: AdditionalCharge }

export function fetchAdditionalCharges(scope?: 'product' | 'service', categoryId?: string) {
  return apiRequest<ListResponse>('/additional-charges', {
    query: { scope, categoryId },
  })
}

export function createAdditionalCharge(payload: AdditionalChargeInput) {
  return apiRequest<ItemResponse>('/additional-charges', { method: 'POST', body: payload })
}

export function updateAdditionalCharge(id: string, payload: AdditionalChargeInput) {
  return apiRequest<ItemResponse>(`/additional-charges/${id}`, { method: 'PUT', body: payload })
}

export function deleteAdditionalCharge(id: string) {
  return apiRequest<{ success: boolean }>(`/additional-charges/${id}`, { method: 'DELETE' })
}
