import { apiRequest } from './client'

export type AdminReview = {
  id: string
  product: { id: string; name: string; images: string[] }
  user: { id: string; name: string; avatarUrl?: string }
  rating: number
  label: string
  comment: string
  photos: string[]
  issueReason?: 'quality' | 'missing' | 'damaged' | 'other' | null
  issueComment?: string
  status: 'pending' | 'approved' | 'rejected'
  helpfulCount: number
  createdAt: string
}

type ListResponse = { success: boolean; data: { items: AdminReview[] } }
type ItemResponse = { success: boolean; data: AdminReview }

export function fetchReviews(status?: string) {
  return apiRequest<ListResponse>('/reviews', {
    query: status ? { status } : undefined,
  })
}

export function approveReview(id: string) {
  return apiRequest<ItemResponse>(`/reviews/${id}/approve`, { method: 'PATCH' })
}

export function rejectReview(id: string) {
  return apiRequest<{ success: boolean; data: { id: string; deleted: boolean } }>(
    `/reviews/${id}/reject`,
    { method: 'PATCH' },
  )
}
