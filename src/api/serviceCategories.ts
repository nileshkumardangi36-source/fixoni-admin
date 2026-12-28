import { apiRequest } from './client'
import type { ServiceCategory } from '../types'

type ListResponse = { success: boolean; data: { items: ServiceCategory[] } }
type ItemResponse = { success: boolean; data: ServiceCategory }

export function fetchServiceCategories() {
  return apiRequest<ListResponse>('/service-categories')
}

export function createServiceCategory(payload: {
  name: string
  image: string
  color?: string
  displayOrder?: number
}) {
  return apiRequest<ItemResponse>('/service-categories', { method: 'POST', body: payload })
}

export function updateServiceCategory(
  id: string,
  payload: { name?: string; image?: string; color?: string; displayOrder?: number },
) {
  return apiRequest<ItemResponse>(`/service-categories/${id}`, { method: 'PUT', body: payload })
}

export function reorderServiceCategories(ids: string[]) {
  return apiRequest<ListResponse>('/service-categories/reorder', {
    method: 'POST',
    body: { ids },
  })
}

export function deleteServiceCategory(id: string) {
  return apiRequest<{ success: boolean }>(`/service-categories/${id}`, { method: 'DELETE' })
}
