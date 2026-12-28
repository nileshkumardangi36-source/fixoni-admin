import { isImageFile } from './imageFile'

/** Compress large images client-side before Cloudinary upload. */
export async function compressImageFile(
  file: File,
  options?: { maxEdge?: number; quality?: number; minBytes?: number },
): Promise<File> {
  const maxEdge = options?.maxEdge ?? 1600
  const quality = options?.quality ?? 0.82
  const minBytes = options?.minBytes ?? 350_000

  if (!isImageFile(file)) return file
  if (
    file.type === 'image/gif' ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    /\.(gif|svg|heic|heif)$/i.test(file.name)
  ) {
    return file
  }
  if (file.size < minBytes) return file

  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    const longest = Math.max(width, height)
    const scale = longest > maxEdge ? maxEdge / longest : 1
    const tw = Math.max(1, Math.round(width * scale))
    const th = Math.max(1, Math.round(height * scale))

    if (scale >= 0.98 && file.size < minBytes * 2) {
      bitmap.close()
      return file
    }

    const canvas = document.createElement('canvas')
    canvas.width = tw
    canvas.height = th
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.clearRect(0, 0, tw, th)
    ctx.drawImage(bitmap, 0, 0, tw, th)

    const corner = ctx.getImageData(0, 0, 1, 1).data
    let hasTransparency = corner[3] < 255
    if (!hasTransparency) {
      const mid = ctx.getImageData(Math.floor(tw / 2), Math.floor(th / 2), 1, 1).data
      const edge = ctx.getImageData(tw - 1, th - 1, 1, 1).data
      hasTransparency = mid[3] < 255 || edge[3] < 255
    }
    const keepAlpha =
      hasTransparency ||
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      file.type === 'image/avif' ||
      /\.(png|webp|avif)$/i.test(file.name)
    bitmap.close()
    bitmap = null

    const outputType = keepAlpha
      ? file.type === 'image/webp'
        ? 'image/webp'
        : 'image/png'
      : 'image/jpeg'

    const blob = await new Promise<Blob | null>((resolve) => {
      if (outputType === 'image/jpeg') {
        canvas.toBlob(resolve, 'image/jpeg', quality)
      } else if (outputType === 'image/webp') {
        canvas.toBlob(resolve, 'image/webp', quality)
      } else {
        canvas.toBlob(resolve, 'image/png')
      }
    })
    if (!blob || blob.size >= file.size) return file

    const base = file.name.replace(/\.[^.]+$/, '') || 'image'
    const ext = outputType === 'image/png' ? 'png' : outputType === 'image/webp' ? 'webp' : 'jpg'
    return new File([blob], `${base}.${ext}`, { type: outputType, lastModified: Date.now() })
  } catch {
    if (bitmap) bitmap.close()
    return file
  }
}
