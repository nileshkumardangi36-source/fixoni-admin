import { apiRequest } from './client'

export type AdLink = {
  type: 'none' | 'product' | 'category' | 'url' | 'route'
  value: string
}

export type AdSlide = {
  imageUrl: string
  link: AdLink
}

export type ShapeKind =
  | 'rectangle'
  | 'rounded'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'trapezoid'
  | 'parallelogram'
  | 'star'
  | 'line'
  | 'zigzag'
  | 'arrow'

export type CanvasElement = {
  id: string
  type: 'text' | 'image' | 'video' | 'button' | 'shape' | 'icon'
  x: number
  y: number
  w: number
  h: number
  rotation: number
  zIndex: number
  text: string
  fontFamily: string
  fontSize: number
  fontWeight: number
  color: string
  align: 'left' | 'center' | 'right'
  imageUrl: string
  objectFit: 'cover' | 'contain' | 'fill'
  fill: string
  borderRadius: number
  shapeKind: ShapeKind
  iconName: string
  link: AdLink
}

export type AdCanvasPage = {
  id: string
  /** Home screen fill behind this card (per-card). */
  stageBackgroundColor: string
  /** Second color when stageBackgroundType is gradient. */
  stageBackgroundColor2: string
  stageBackgroundType: 'solid' | 'gradient'
  background: {
    type: 'color' | 'image'
    color: string
    imageUrl: string
  }
  elements: CanvasElement[]
}

export type AdCanvas = {
  pages: AdCanvasPage[]
  /** @deprecated legacy first-page mirror */
  background?: AdCanvasPage['background']
  /** @deprecated legacy first-page mirror */
  elements?: CanvasElement[]
}

export type Advertisement = {
  id: string
  name: string
  systemKey: string | null
  deletable: boolean
  format: 'image_banner' | 'image_strip' | 'canvas_banner'
  placement: 'home_hero' | 'home_mid_strip' | 'home_above_recently_viewed' | 'home_below_recently_viewed' | 'category_top' | 'cart_footer'
  categoryId: string | null
  size: 'hero' | 'strip' | 'banner_md'
  stageBackgroundColor: string
  slideMode: 'none' | 'manual' | 'auto'
  intervalMs: number
  status: 'draft' | 'published'
  sortOrder: number
  slides: AdSlide[]
  canvas: AdCanvas | null
  publishedAt: string | null
  createdAt?: string
  updatedAt?: string
}

export type CreateAdInput = {
  name: string
  format: 'image_banner' | 'image_strip'
  placement: Advertisement['placement']
  size: Advertisement['size']
  slideMode: Advertisement['slideMode']
  intervalMs?: number
  categoryId?: string
}

type ListResponse = { success: boolean; data: { items: Advertisement[] } }
type ItemResponse = { success: boolean; data: Advertisement }

export function fetchAds(query?: { placement?: string; status?: string }) {
  return apiRequest<ListResponse>('/ads', { query })
}

export function fetchAd(id: string) {
  return apiRequest<ItemResponse>(`/ads/${id}`)
}

export function fetchHomeMainBanner() {
  return apiRequest<ItemResponse>('/ads/by-system/home_main_banner')
}

export function createAd(payload: CreateAdInput) {
  return apiRequest<ItemResponse>('/ads', { method: 'POST', body: payload })
}

export function updateAd(
  id: string,
  payload: Partial<{
    name: string
    placement: Advertisement['placement']
    size: Advertisement['size']
    slideMode: Advertisement['slideMode']
    intervalMs: number
    sortOrder: number
    slides: AdSlide[]
    canvas: AdCanvas | null
    stageBackgroundColor: string
    categoryId: string | null
    status: 'draft' | 'published'
  }>,
) {
  return apiRequest<ItemResponse>(`/ads/${id}`, { method: 'PUT', body: payload })
}

export function publishAd(id: string) {
  return apiRequest<ItemResponse>(`/ads/${id}/publish`, { method: 'POST' })
}

export function unpublishAd(id: string) {
  return apiRequest<ItemResponse>(`/ads/${id}/unpublish`, { method: 'POST' })
}

export function deleteAd(id: string) {
  return apiRequest<{ success: boolean }>(`/ads/${id}`, { method: 'DELETE' })
}
