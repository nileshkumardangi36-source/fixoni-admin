import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react'
import { ImageThumb } from './ImageThumb'
import { ImageUploadZone } from './ImageUploadZone'

type Props = {
  urls: string[]
  onChange: (urls: string[]) => void
  uploading?: boolean
  uploadLabel?: string
  onFiles: (files: FileList | File[]) => void | Promise<void>
  /** Show “Cover” on the first image (product gallery). Default true. */
  showCoverBadge?: boolean
}

function moveItem(list: string[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) {
    return list
  }
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function SortableImageGrid({
  urls,
  onChange,
  uploading = false,
  uploadLabel = 'Add images',
  onFiles,
  showCoverBadge = true,
}: Props) {
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const dragIndexRef = useRef<number | null>(null)
  const canReorder = urls.length > 1

  function handleDeleted(deleted: string) {
    onChange(urls.filter((url) => url !== deleted))
  }

  function reorder(from: number, to: number) {
    if (!canReorder) return
    onChange(moveItem(urls, from, to))
  }

  function clearDrag() {
    dragIndexRef.current = null
    setDraggingIndex(null)
    setOverIndex(null)
  }

  return (
    <div className="sortable-image-grid-wrap">
      <div className="thumb-grid sortable-image-grid" role="list" aria-label="Product images">
        {urls.map((url, index) => {
          const isDragging = draggingIndex === index
          const isOver = overIndex === index && draggingIndex !== null && draggingIndex !== index
          const isCover = showCoverBadge && index === 0

          return (
            <div
              key={`${url}-${index}`}
              role="listitem"
              className={[
                'sortable-thumb',
                isDragging ? 'is-dragging' : '',
                isOver ? 'is-drop-target' : '',
                canReorder ? 'is-reorderable' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              draggable={canReorder}
              onDragStart={(e) => {
                if (!canReorder) return
                dragIndexRef.current = index
                setDraggingIndex(index)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', String(index))
                // Hide the default ghost a bit for a cleaner feel.
                if (e.currentTarget instanceof HTMLElement) {
                  e.dataTransfer.setDragImage(e.currentTarget, 40, 40)
                }
              }}
              onDragEnd={clearDrag}
              onDragOver={(e) => {
                if (!canReorder || dragIndexRef.current == null) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (overIndex !== index) setOverIndex(index)
              }}
              onDragLeave={() => {
                if (overIndex === index) setOverIndex(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                const from = dragIndexRef.current
                clearDrag()
                if (from == null) return
                reorder(from, index)
              }}
            >
              {canReorder ? (
                <span className="sortable-thumb-handle" title="Drag to reorder" aria-hidden>
                  <GripVertical size={14} strokeWidth={2.4} />
                </span>
              ) : null}

              <div className="sortable-thumb-media">
                {isCover ? <span className="sortable-thumb-cover">Cover</span> : null}
                <ImageThumb url={url} onDeleted={handleDeleted} />
              </div>

              {canReorder ? (
                <div className="sortable-thumb-actions">
                  <button
                    type="button"
                    className="sortable-move-btn"
                    aria-label="Move image left"
                    title="Move left"
                    disabled={index === 0}
                    onClick={() => reorder(index, index - 1)}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className="sortable-move-btn"
                    aria-label="Move image right"
                    title="Move right"
                    disabled={index === urls.length - 1}
                    onClick={() => reorder(index, index + 1)}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              ) : null}
            </div>
          )
        })}

        <ImageUploadZone
          multiple
          squareSize={1200}
          uploading={uploading}
          label={uploadLabel}
          onFiles={onFiles}
          onExisting={(assets) => {
            const additions = assets.map((asset) => asset.url).filter((url) => !urls.includes(url))
            if (additions.length) onChange([...urls, ...additions])
          }}
        />
      </div>

      <p className="muted-note sortable-image-hint">Recommended aspect ratio: 1:1<br />Recommended resolution: 1200 × 1200 px</p>
      {canReorder ? (
        <p className="muted-note sortable-image-hint">
          Drag to reorder · use arrows for fine control · first image is the cover
        </p>
      ) : null}
    </div>
  )
}
