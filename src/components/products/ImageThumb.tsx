import { useState } from 'react'
import { LoaderCircle, Trash2 } from 'lucide-react'
import { deleteImage } from '../../api/uploads'

type Props = {
  url: string
  alt?: string
  kind?: 'image' | 'video'
  className?: string
  /** Set false when the parent deletes from Cloudinary later (e.g. on save). */
  deleteRemote?: boolean
  onDeleted: (url: string) => void
}

export function ImageThumb({
  url,
  alt = '',
  kind = 'image',
  className = '',
  deleteRemote = true,
  onDeleted,
}: Props) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const isVideo = kind === 'video' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) || url.includes('/video/upload/')

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (deleting) return

    if (!deleteRemote) {
      onDeleted(url)
      return
    }

    setDeleting(true)
    setError('')
    try {
      await deleteImage(url, isVideo ? 'video' : 'image')
      onDeleted(url)
    } catch (err) {
      // Keep the preview so the field never points at a file that still exists.
      setError(err instanceof Error ? err.message : 'Delete failed')
      setDeleting(false)
    }
  }

  return (
    <div className="thumb-block">
      <div
        className={`thumb-wrap ${isVideo ? 'thumb-wrap-video' : ''} ${deleting ? 'is-deleting' : ''} ${className}`.trim()}
      >
        {isVideo ? (
          <video src={url} muted playsInline preload="metadata" />
        ) : (
          <img src={url} alt={alt} />
        )}
        <div className="thumb-hover">
          <button
            type="button"
            className="thumb-delete-btn"
            onClick={handleDelete}
            onPointerDown={(e) => e.stopPropagation()}
            disabled={deleting}
            aria-label={isVideo ? 'Delete video' : 'Delete image'}
            title="Delete from Cloudinary"
          >
            {deleting ? <LoaderCircle className="spin" size={16} /> : <Trash2 size={16} />}
          </button>
        </div>
      </div>
      {error ? <p className="thumb-error">{error}</p> : null}
    </div>
  )
}
