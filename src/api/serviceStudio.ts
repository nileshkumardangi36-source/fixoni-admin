import { apiRequest } from './client'
import type {
  ServiceBlueprint,
  ServiceFulfillmentTemplate,
  ServiceStudioEvaluation,
  ServiceStudioLibraryItem,
  ServiceReleaseReadiness,
  ServiceStudioSections,
  ServiceStudioVersion,
  ServiceTrackingSection,
  ServiceWorkflowSection,
} from '../types'

type StudioService = {
  id: string
  name: string
  isActive: boolean
  categoryName: string
  price: number
  discountPrice: number | null
  customerExperienceRuntime: 'LEGACY' | 'STUDIO_V1'
  customerExperienceVersionId: string | null
}

export function updateStudioLiveContent(serviceId: string, expectedRevision: number) {
  return apiRequest<{ success: boolean; data: { versionNumber: number } }>(`/admin/service-studio/services/${serviceId}/live-content`, { method: 'POST', body: { expectedRevision } })
}

export async function setStudioCustomerRuntime(
  serviceId: string,
  input: { mode: 'LEGACY' | 'STUDIO_V1'; publishedVersionId?: string },
) {
  return apiRequest<{
    success: boolean
    data: { mode: 'LEGACY' | 'STUDIO_V1'; publishedVersionId: string | null; versionNumber?: number }
  }>(`/admin/service-studio/services/${serviceId}/customer-runtime`, {
    method: 'POST',
    body: input,
  })
}

export async function fetchStudioLibrary() {
  return apiRequest<{
    success: boolean
    data: { items: ServiceStudioLibraryItem[] }
  }>('/admin/service-studio/library')
}

export async function fetchServiceStudio(serviceId: string) {
  return apiRequest<{
    success: boolean
    data: { service: StudioService; blueprint: ServiceBlueprint }
  }>(`/admin/service-studio/services/${serviceId}`)
}

export async function createStudioDraft(serviceId: string) {
  return apiRequest<{ success: boolean; data: ServiceBlueprint }>(
    `/admin/service-studio/services/${serviceId}/draft`,
    { method: 'POST' },
  )
}

export async function createStudioService(input: {
  mode: 'scratch' | 'template'
  fulfillmentTemplate?: ServiceFulfillmentTemplate
}) {
  return apiRequest<{
    success: boolean
    data: { serviceId: string; blueprint: ServiceBlueprint }
  }>('/admin/service-studio/services', { method: 'POST', body: input })
}

export async function saveStudioSections(
  serviceId: string,
  sections: ServiceStudioSections,
  expectedRevision: number,
) {
  return apiRequest<{ success: boolean; data: ServiceBlueprint }>(
    `/admin/service-studio/services/${serviceId}/draft`,
    {
      method: 'PATCH',
      body: { expectedRevision, sections },
    },
  )
}

export async function validateServiceStudio(serviceId: string) {
  return apiRequest<{
    success: boolean
    data: ServiceReleaseReadiness
  }>(`/admin/service-studio/services/${serviceId}/validate`, { method: 'POST' })
}

export async function evaluateStudioConfiguration(
  serviceId: string,
  input: { selectedSubServiceIds: string[]; selectedOptionIds: string[]; answers?: Array<{ fieldId: string; value: unknown }> },
) {
  return apiRequest<{ success: boolean; data: ServiceStudioEvaluation }>(
    `/admin/service-studio/services/${serviceId}/evaluate`,
    { method: 'POST', body: input },
  )
}

export async function publishServiceStudio(serviceId: string, input: { expectedRevision: number; idempotencyKey: string; releaseNote?: string }) {
  return apiRequest<{
    success: boolean
    data: {
      blueprint: ServiceBlueprint
      publishedVersion: ServiceStudioVersion
      runtimeActivated: boolean
      customerExperienceRuntime: 'LEGACY' | 'STUDIO_V1'
      customerExperienceVersionId: string | null
    }
  }>(`/admin/service-studio/services/${serviceId}/publish`, {
    method: 'POST',
    body: input,
  })
}

export async function fetchServiceVersions(serviceId: string, before?: string) {
  const query = before ? `?before=${encodeURIComponent(before)}` : ''
  return apiRequest<{ success: boolean; data: { items: ServiceStudioVersion[]; nextCursor: string | null } }>(`/admin/service-studio/services/${serviceId}/versions${query}`)
}

export async function fetchServiceVersion(serviceId: string, versionId: string) {
  return apiRequest<{ success: boolean; data: ServiceStudioVersion & { definition: ServiceStudioSections } }>(`/admin/service-studio/services/${serviceId}/versions/${versionId}`)
}

export async function createDraftFromServiceVersion(serviceId: string, versionId: string, expectedRevision: number) {
  return apiRequest<{ success: boolean; data: ServiceBlueprint }>(`/admin/service-studio/services/${serviceId}/versions/${versionId}/create-draft`, { method: 'POST', body: { expectedRevision, confirmCurrentDraft: true } })
}

export async function fetchWorkflowTemplates() {
  return apiRequest<{ success: boolean; data: { items: Array<{ key: string; label: string; fulfillmentTemplate: ServiceFulfillmentTemplate }> } }>('/admin/service-studio/workflow/templates')
}

export async function loadWorkflowTemplate(serviceId: string, templateKey: string) {
  return apiRequest<{ success: boolean; data: { workflow: ServiceWorkflowSection; tracking: ServiceTrackingSection } }>(`/admin/service-studio/services/${serviceId}/workflow/template`, { method: 'POST', body: { templateKey } })
}

export async function simulateStudioWorkflow(serviceId: string, input: { currentNodeId: string; actor: 'PROVIDER' | 'CUSTOMER'; audience: 'customer' | 'provider' | 'admin'; paymentReady: boolean; scheduledWindowOpen: boolean }) {
  return apiRequest<{ success: boolean; data: { currentNodeId: string; allowedActions: Array<{ actionKey: string; label: string; kind: string; iconKey: string }>; upcomingAction?: { label: string; availableAt: string; reason: string } | null; idleMessage?: string | null; timeline: Array<{ key: string; label: string; description: string; state: string; at?: string | null }> } }>(`/admin/service-studio/services/${serviceId}/workflow/simulate`, { method: 'POST', body: input })
}
