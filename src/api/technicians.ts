import { apiRequest } from './client'
import type { TechnicianPartner, TechnicianPartnerInput, TechnicianStatus } from '../types'

type ListResponse = {
  success: boolean
  data: { items: TechnicianPartner[]; total: number; page: number; limit: number; hasMore: boolean }
}

type OneResponse = {
  success: boolean
  data: TechnicianPartner
}

export type PartnerFilters = { search?: string; status?: TechnicianStatus | 'blocked' | ''; serviceId?: string; capabilityId?: string; capabilityStatus?: TechnicianStatus | ''; page?: number; limit?: number }
export type PartnerCatalogService = { id: string; name: string; capabilities: Array<{ id: string; label: string; kind: string }> }
export async function fetchPartnerCapabilityCatalog() {
  return apiRequest<{ success: boolean; data: { services: PartnerCatalogService[] } }>('/admin/technicians/capability-catalog')
}
export async function fetchAdminTechnicians(filters: PartnerFilters = {}) {
  return apiRequest<ListResponse>('/admin/technicians', {
    query: filters,
  })
}

export async function fetchAdminTechnician(id: string) {
  return apiRequest<OneResponse>(`/admin/technicians/${id}`)
}

export async function createAdminTechnician(payload: TechnicianPartnerInput) {
  return apiRequest<OneResponse>('/admin/technicians', {
    method: 'POST',
    body: payload,
  })
}

export async function approveAdminTechnician(id: string, message = '') {
  return apiRequest<OneResponse>(`/admin/technicians/${id}/approve`, {
    method: 'POST',
    body: { message },
  })
}

export async function rejectAdminTechnician(id: string, message = '') {
  return apiRequest<OneResponse>(`/admin/technicians/${id}/reject`, {
    method: 'POST',
    body: { message },
  })
}

export async function reviewTechnicianCapability(
  id: string,
  capabilityId: string,
  status: 'approved' | 'rejected',
) {
  return apiRequest<{ success: boolean; message: string }>(
    `/admin/technicians/${id}/capabilities/${encodeURIComponent(capabilityId)}`,
    { method: 'PATCH', body: { status } },
  )
}

export async function blockAdminTechnician(id: string, message = '') {
  return apiRequest<OneResponse>(`/admin/technicians/${id}/block`, {
    method: 'POST',
    body: { message },
  })
}

export async function unblockAdminTechnician(id: string) {
  return apiRequest<OneResponse>(`/admin/technicians/${id}/unblock`, {
    method: 'POST',
    body: {},
  })
}

export async function deleteAdminTechnician(id: string) {
  return apiRequest<{
    success: boolean
    message: string
    data: { id: string; technicianId: string; name: string; imagesRemoved: number }
  }>(`/admin/technicians/${id}`, {
    method: 'DELETE',
    body: {},
  })
}

export async function checkTechnicianIdAvailable(technicianId: string) {
  return apiRequest<{
    success: boolean
    data: { technicianId: string; available: boolean; label?: string }
  }>('/technician-auth/check-id', {
    query: { technicianId },
  })
}
