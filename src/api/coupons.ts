import { apiRequest } from './client'
import type { ProductCoupon } from '../types'

export type GlobalCoupon = ProductCoupon & {
  bannerImageUrl?: string
  createdAt?: string
  updatedAt?: string
}

export type GlobalCouponInput = {
  code: string
  title?: string
  description?: string
  discountType: 'percent' | 'flat'
  discountValue: number
  visibility: 'hidden' | 'unhidden'
  minOrderAmount?: number
  maxDiscount?: number | null
  isActive?: boolean
  bannerImageUrl?: string
}

type ListResponse = { success: boolean; data: { items: GlobalCoupon[] } }
type ItemResponse = { success: boolean; data: GlobalCoupon }

export function fetchGlobalCoupons() {
  return apiRequest<ListResponse>('/coupons')
}

export function createGlobalCoupon(payload: GlobalCouponInput) {
  return apiRequest<ItemResponse>('/coupons', { method: 'POST', body: payload })
}

export function updateGlobalCoupon(id: string, payload: GlobalCouponInput) {
  return apiRequest<ItemResponse>(`/coupons/${id}`, { method: 'PUT', body: payload })
}

export function deleteGlobalCoupon(id: string) {
  return apiRequest<{ success: boolean }>(`/coupons/${id}`, { method: 'DELETE' })
}
