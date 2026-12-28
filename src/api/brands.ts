import { apiRequest } from './client'
import type { Brand } from '../types'

type ListResponse = { success: boolean; data: { items: Brand[] } }
type ItemResponse = { success: boolean; data: Brand }

export function fetchBrands() {
  return apiRequest<ListResponse>('/brands')
}

export function createBrand(payload: { name: string; image: string; displayOrder?: number }) {
  return apiRequest<ItemResponse>('/brands', { method: 'POST', body: payload })
}

export function updateBrand(
  id: string,
  payload: { name?: string; image?: string; displayOrder?: number },
) {
  return apiRequest<ItemResponse>(`/brands/${id}`, { method: 'PUT', body: payload })
}

export function reorderBrands(ids: string[]) {
  return apiRequest<ListResponse>('/brands/reorder', {
    method: 'POST',
    body: { ids },
  })
}

export function deleteBrand(id: string) {
  return apiRequest<{ success: boolean }>(`/brands/${id}`, { method: 'DELETE' })
}
