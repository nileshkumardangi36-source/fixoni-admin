import { apiRequest } from './client'
import type { TechnicianService, TechnicianServiceInput } from '../types'

type ListResponse = {
  success: boolean
  data: { items: TechnicianService[] }
}

type OneResponse = {
  success: boolean
  data: TechnicianService
}

export async function fetchAdminServices() {
  return apiRequest<ListResponse>('/admin/services')
}

export async function fetchAdminService(id: string) {
  return apiRequest<OneResponse>(`/admin/services/${id}`)
}

export async function createAdminService(payload: TechnicianServiceInput) {
  return apiRequest<OneResponse>('/admin/services', {
    method: 'POST',
    body: payload,
  })
}

export async function updateAdminService(id: string, payload: Partial<TechnicianServiceInput>) {
  return apiRequest<OneResponse>(`/admin/services/${id}`, {
    method: 'PUT',
    body: payload,
  })
}

export async function deleteAdminService(id: string) {
  return apiRequest<{ success: boolean; message: string }>(`/admin/services/${id}`, {
    method: 'DELETE',
  })
}
