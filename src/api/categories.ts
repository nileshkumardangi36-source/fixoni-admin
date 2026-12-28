import { apiRequest } from './client'
import type { Category } from '../types'

type ListResponse = { success: boolean; data: { items: Category[] } }
type ItemResponse = { success: boolean; data: Category }

export function fetchCategories() {
  return apiRequest<ListResponse>('/categories')
}

export function createCategory(payload: { name: string; image: string; displayOrder?: number }) {
  return apiRequest<ItemResponse>('/categories', { method: 'POST', body: payload })
}

export function updateCategory(
  id: string,
  payload: { name?: string; image?: string; displayOrder?: number },
) {
  return apiRequest<ItemResponse>(`/categories/${id}`, { method: 'PUT', body: payload })
}

export function reorderCategories(ids: string[]) {
  return apiRequest<ListResponse>('/categories/reorder', {
    method: 'POST',
    body: { ids },
  })
}

export function deleteCategory(id: string) {
  return apiRequest<{ success: boolean }>(`/categories/${id}`, { method: 'DELETE' })
}
