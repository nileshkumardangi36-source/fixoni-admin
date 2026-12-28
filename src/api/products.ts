import { apiRequest } from './client'
import type { Product, ProductInput } from '../types'

type ListResponse = {
  success: boolean
  data: { items: Product[]; page: number; limit: number; total: number }
}
type ItemResponse = { success: boolean; data: Product }
type TagsResponse = { success: boolean; data: { items: string[] } }

export type ProductListQuery = {
  q?: string
  category?: string
  brand?: string
  tag?: string
  status?: string
  page?: number
  limit?: number
}

export function fetchActiveProducts(query: ProductListQuery = {}) {
  return apiRequest<ListResponse>('/shop/products', { query })
}

export function fetchProducts(query: ProductListQuery = {}) {
  return apiRequest<ListResponse>('/products', { query })
}

export function fetchProduct(id: string) {
  return apiRequest<ItemResponse>(`/products/${id}`)
}

export function createProduct(payload: ProductInput) {
  return apiRequest<ItemResponse>('/products', { method: 'POST', body: payload })
}

export function updateProduct(id: string, payload: ProductInput) {
  return apiRequest<ItemResponse>(`/products/${id}`, { method: 'PUT', body: payload })
}

export function deleteProduct(id: string) {
  return apiRequest<{ success: boolean }>(`/products/${id}`, { method: 'DELETE' })
}

export function deleteProducts(ids: string[]) {
  return apiRequest<{ success: boolean; data: { deletedCount: number } }>('/products/batch-delete', {
    method: 'POST',
    body: { ids },
  })
}

export function fetchProductTags() {
  return apiRequest<TagsResponse>('/products/meta/tags')
}
