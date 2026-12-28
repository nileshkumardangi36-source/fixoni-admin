import { apiRequest } from './client'
import type { DeliveryPartner, DeliveryPartnerInput, TechnicianStatus } from '../types'

type ListResponse = {
  success: boolean
  data: { items: DeliveryPartner[] }
}

type OneResponse = {
  success: boolean
  data: DeliveryPartner
}

export async function fetchAdminDeliveryPartners(status?: TechnicianStatus | '') {
  return apiRequest<ListResponse>('/admin/delivery-partners', {
    query: status ? { status } : undefined,
  })
}

export async function fetchAdminDeliveryPartner(id: string) {
  return apiRequest<OneResponse>(`/admin/delivery-partners/${id}`)
}

export async function createAdminDeliveryPartner(payload: DeliveryPartnerInput) {
  return apiRequest<OneResponse>('/admin/delivery-partners', {
    method: 'POST',
    body: payload,
  })
}

export async function approveAdminDeliveryPartner(id: string, message = '') {
  return apiRequest<OneResponse>(`/admin/delivery-partners/${id}/approve`, {
    method: 'POST',
    body: { message },
  })
}

export async function rejectAdminDeliveryPartner(id: string, message = '') {
  return apiRequest<OneResponse>(`/admin/delivery-partners/${id}/reject`, {
    method: 'POST',
    body: { message },
  })
}

export async function blockAdminDeliveryPartner(id: string, message = '') {
  return apiRequest<OneResponse>(`/admin/delivery-partners/${id}/block`, {
    method: 'POST',
    body: { message },
  })
}

export async function unblockAdminDeliveryPartner(id: string) {
  return apiRequest<OneResponse>(`/admin/delivery-partners/${id}/unblock`, {
    method: 'POST',
    body: {},
  })
}

export async function checkDeliveryPartnerIdAvailable(deliveryPartnerId: string) {
  return apiRequest<{
    success: boolean
    data: { deliveryPartnerId: string; available: boolean; label?: string }
  }>('/delivery-auth/check-id', {
    query: { deliveryPartnerId },
  })
}
