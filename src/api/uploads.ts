import { apiRequest } from './client'
import { compressImageFile } from '../utils/compressImage'
import { getAdminUploadMetadata } from '../utils/adminMediaUploadSession'

// Match the upload roots accepted by server/src/routes/uploads.js. Admin
// permission names (e.g. advertisements) are not necessarily storage paths.
type UploadRoot =
  | 'ecommerce' | 'technician-partner' | 'delivery-partner' | 'technician-services'
  | 'service-studio' | 'service-categories' | 'services' | 'categories' | 'brands'
  | 'products' | 'ads' | 'coupons' | 'broadcasts' | 'descriptions' | 'avatars'
export type UploadFolder = UploadRoot | `${UploadRoot}/${string}`

export type AdminMediaAsset = {
  id: string
  name: string
  tags: string[]
  url: string
  publicId: string
  resourceType: 'image' | 'video'
  playbackUrl?: string
  thumbnailUrl?: string
  folder: string
  originalFilename?: string
  mimeType?: string
  format?: string
  width?: number | null
  height?: number | null
  duration?: number | null
  bytes?: number
  createdAt: string
  updatedAt: string
}

type UploadResponse = {
  success: boolean
  data: {
    url: string
    publicId: string
    resourceType?: 'image' | 'video'
    playbackUrl?: string
    thumbnailUrl?: string
    format?: string
    width?: number
    height?: number
    duration?: number
    bytes?: number
    asset?: AdminMediaAsset | null
  }
}

export async function uploadImage(file: File, folder: UploadFolder = 'ecommerce', maxEdge?: number) {
  const metadata = getAdminUploadMetadata(file)
  if (!metadata?.name || !metadata.tags.length) {
    throw new Error('Image name and at least one tag are required before upload.')
  }
  const prepared = await compressImageFile(file, { maxEdge })
  const formData = new FormData()
  formData.append('file', prepared)
  formData.append('folder', folder)
  formData.append('name', metadata.name)
  formData.append('tags', JSON.stringify(metadata.tags))
  return apiRequest<UploadResponse>('/uploads/admin', { method: 'POST', formData })
}

export async function listAdminMedia(params: { q?: string; date?: string; page?: number; limit?: number; mediaType?: 'image' | 'video' | 'media' } = {}) {
  return apiRequest<{
    success: boolean
    data: { items: AdminMediaAsset[]; page: number; limit: number; total: number; pages: number }
  }>('/uploads/admin/library', {
    query: {
      q: params.q,
      date: params.date,
      page: params.page,
      limit: params.limit,
      type: params.mediaType || 'image',
      timezoneOffset: new Date().getTimezoneOffset(),
    },
  })
}

export async function uploadVideo(file: File, folder: UploadFolder = 'ecommerce/videos') {
  const metadata = getAdminUploadMetadata(file)
  if (!metadata?.name || !metadata.tags.length) {
    throw new Error('Video name and at least one tag are required before upload.')
  }
  const formData = new FormData()
  formData.append('file', file)
  formData.append('folder', folder)
  formData.append('name', metadata.name)
  formData.append('tags', JSON.stringify(metadata.tags))
  return apiRequest<UploadResponse>('/uploads/admin/video', { method: 'POST', formData })
}

export async function deleteImage(urlOrPublicId: string, resourceType?: 'image' | 'video') {
  return apiRequest<{ success: boolean; data: { publicId: string } }>('/uploads', {
    method: 'DELETE',
    body: {
      url: urlOrPublicId,
      ...(resourceType ? { resourceType } : {}),
    },
  })
}
