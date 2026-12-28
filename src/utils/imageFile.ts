const IMAGE_EXTS = new Set([
  'jpg',
  'jpeg',
  'jfif',
  'png',
  'webp',
  'gif',
  'bmp',
  'avif',
  'heic',
  'heif',
  'tif',
  'tiff',
  'svg',
  'ico',
])

const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv'])

export const IMAGE_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,image/heic,image/heif,image/svg+xml,image/tiff,image/x-icon,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.heic,.heif,.tif,.tiff,.svg,.ico'

export const MEDIA_ACCEPT = `${IMAGE_ACCEPT},video/*,.mp4,.webm,.mov,.m4v`

function extOf(file: File) {
  const match = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)
  return match ? match[1] : ''
}

export function isImageFile(file: File | null | undefined) {
  if (!file) return false
  const type = (file.type || '').toLowerCase()
  if (type.startsWith('image/')) return true
  return IMAGE_EXTS.has(extOf(file))
}

export function isVideoFile(file: File | null | undefined) {
  if (!file) return false
  const type = (file.type || '').toLowerCase()
  if (type.startsWith('video/')) return true
  return VIDEO_EXTS.has(extOf(file))
}
