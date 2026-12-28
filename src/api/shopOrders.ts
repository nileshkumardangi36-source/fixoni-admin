import { apiRequest } from './client'

export type DeliveryChargeConfig = {
  firstOrderFreeEnabled: boolean
  freeDeliveryThreshold: number
  standardDeliveryCharge: number
  currency: string
  updatedAt?: string | null
}

export type ShopOrderItem = {
  id: string
  productId: string
  productTitle: string
  productImage: string
  productDescription?: string
  variantName?: string
  variantImage?: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export type ShopOrderPricing = {
  subtotal: number
  discount: number
  additionalCharges: number
  deliveryCharge: number
  deliveryChargeRule?: string
  tax: number
  total: number
  currency: string
  additionalChargesBreakdown?: Array<{ name: string; amount: number }>
}

export type ShopOrderTimelineStep = {
  status: string
  statusLabel: string
  at?: string | null
  note?: string
}

export type ShopOrder = {
  id: string
  orderNumber: string
  status: string
  statusLabel: string
  itemCount: number
  items: ShopOrderItem[]
  pricing: ShopOrderPricing
  deliveryAddress?: Record<string, unknown> | null
  contactPhone?: string
  customer?: { name?: string; phone?: string; email?: string } | null
  customerId?: string
  payment: {
    status: string
    statusLabel: string
    gateway: string
    amount?: number
    currency?: string
    orderId?: string
    paymentId?: string
    paidAt?: string | null
  }
  timeline: ShopOrderTimelineStep[]
  orderedAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export type ProductFilterOption = { id: string; name: string; image?: string }

export function fetchDeliveryCharges() {
  return apiRequest<{ success: boolean; data: DeliveryChargeConfig }>('/admin/delivery-charges')
}

export function updateDeliveryCharges(body: {
  firstOrderFreeEnabled: boolean
  freeDeliveryThreshold: number
  standardDeliveryCharge: number
}) {
  return apiRequest<{ success: boolean; data: DeliveryChargeConfig }>('/admin/delivery-charges', {
    method: 'PUT',
    body,
  })
}

export function fetchAdminShopOrders(params: {
  q?: string
  status?: string
  paymentStatus?: string
  productId?: string
  from?: string
  to?: string
  page?: number
  limit?: number
}) {
  return apiRequest<{
    success: boolean
    data: { items: ShopOrder[]; page: number; limit: number; total: number }
  }>('/admin/shop-orders', { query: params })
}

export function fetchShopOrderProductsFilter(q?: string) {
  return apiRequest<{ success: boolean; data: { items: ProductFilterOption[] } }>(
    '/admin/shop-orders/products-filter',
    { query: { q } },
  )
}

export function fetchAdminShopOrder(id: string) {
  return apiRequest<{ success: boolean; data: ShopOrder }>(`/admin/shop-orders/${id}`)
}

export function updateShopOrderTracking(
  id: string,
  body: { status: string; at?: string },
) {
  return apiRequest<{ success: boolean; data: ShopOrder }>(
    `/admin/shop-orders/${id}/tracking`,
    { method: 'POST', body },
  )
}
