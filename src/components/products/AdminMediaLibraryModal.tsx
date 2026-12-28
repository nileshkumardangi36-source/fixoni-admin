import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, ImageIcon, LoaderCircle, Search, Video, X } from 'lucide-react'
import { listAdminMedia, type AdminMediaAsset } from '../../api/uploads'
import { Modal } from '../ui/Modal'

type MediaType = 'image' | 'video' | 'media'

type Props = {
  open: boolean
  multiple?: boolean
  mediaType?: MediaType
  onClose: () => void
  onUse: (assets: AdminMediaAsset[]) => void | Promise<void>
}

function typeCopy(type: MediaType) {
  if (type === 'video') return { singular: 'video', plural: 'videos' }
  if (type === 'media') return { singular: 'file', plural: 'media files' }
  return { singular: 'image', plural: 'images' }
}

function isVideo(asset: AdminMediaAsset) {
  return asset.resourceType === 'video' || asset.url.includes('/video/upload/')
}

function AssetThumbnail({ asset }: { asset: AdminMediaAsset }) {
  if (!isVideo(asset)) return <img src={asset.url} alt={asset.name} loading="lazy" />
  if (asset.thumbnailUrl) return <img src={asset.thumbnailUrl} alt={asset.name} loading="lazy" />
  return <video src={asset.playbackUrl || asset.url} muted playsInline preload="metadata" aria-label={asset.name} />
}

export function AdminMediaLibraryModal({ open, multiple = false, mediaType = 'image', onClose, onUse }: Props) {
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [date, setDate] = useState('')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<AdminMediaAsset[]>([])
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Map<string, AdminMediaAsset>>(new Map())
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [trayCanGoBack, setTrayCanGoBack] = useState(false)
  const [trayCanGoForward, setTrayCanGoForward] = useState(false)
  const clickTimer = useRef<number | null>(null)
  const selectedTrayRef = useRef<HTMLDivElement>(null)
  const copy = typeCopy(mediaType)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (!open) return
    setSelected(new Map())
    setPreviewId(null)
    setPage(1)
  }, [open, mediaType])

  useEffect(() => setPage(1), [debouncedQuery, date])

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    setError('')
    void listAdminMedia({ q: debouncedQuery, date, page, limit: 24, mediaType })
      .then((response) => {
        if (!active) return
        setItems(response.data.items)
        setPages(response.data.pages)
        setTotal(response.data.total)
      })
      .catch((caught) => {
        if (!active) return
        setItems([])
        setError(caught instanceof Error ? caught.message : 'Could not load the Media Library')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [date, debouncedQuery, mediaType, open, page])

  useEffect(() => () => {
    if (clickTimer.current !== null) window.clearTimeout(clickTimer.current)
  }, [])

  const allPageSelected = useMemo(
    () => items.length > 0 && items.every((item) => selected.has(item.id)),
    [items, selected],
  )
  const selectedItems = useMemo(() => [...selected.values()], [selected])
  const previewItem = previewId ? items.find((item) => item.id === previewId) || selected.get(previewId) || null : null
  const previewItems = previewItem && items.some((item) => item.id === previewItem.id) ? items : selectedItems
  const previewIndex = previewItem ? previewItems.findIndex((item) => item.id === previewItem.id) : -1

  function toggle(item: AdminMediaAsset) {
    if (!multiple) {
      setSelected((current) => current.has(item.id) ? new Map() : new Map([[item.id, item]]))
      return
    }
    setSelected((current) => {
      const next = new Map(current)
      if (next.has(item.id)) next.delete(item.id)
      else next.set(item.id, item)
      return next
    })
  }

  function togglePage() {
    setSelected((current) => {
      const next = new Map(current)
      if (allPageSelected) items.forEach((item) => next.delete(item.id))
      else items.forEach((item) => next.set(item.id, item))
      return next
    })
  }

  function selectAfterSingleClick(item: AdminMediaAsset) {
    if (clickTimer.current !== null) window.clearTimeout(clickTimer.current)
    clickTimer.current = window.setTimeout(() => {
      clickTimer.current = null
      toggle(item)
    }, 190)
  }

  function openPreview(item: AdminMediaAsset) {
    if (clickTimer.current !== null) {
      window.clearTimeout(clickTimer.current)
      clickTimer.current = null
    }
    setPreviewId(item.id)
  }

  function handleCardKey(event: ReactKeyboardEvent<HTMLDivElement>, item: AdminMediaAsset) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggle(item)
    }
  }

  const movePreview = useCallback((direction: -1 | 1) => {
    const next = previewIndex + direction
    if (next >= 0 && next < previewItems.length) setPreviewId(previewItems[next].id)
  }, [previewIndex, previewItems])

  useEffect(() => {
    if (!previewItem) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        setPreviewId(null)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        movePreview(-1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        movePreview(1)
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [movePreview, previewItem])

  function updateTrayNavigation() {
    const tray = selectedTrayRef.current
    if (!tray) return
    setTrayCanGoBack(tray.scrollLeft > 2)
    setTrayCanGoForward(tray.scrollLeft + tray.clientWidth < tray.scrollWidth - 2)
  }

  useEffect(() => {
    if (!multiple || !open) return
    const frame = window.requestAnimationFrame(updateTrayNavigation)
    const tray = selectedTrayRef.current
    const observer = tray && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateTrayNavigation) : null
    if (tray && observer) observer.observe(tray)
    return () => {
      window.cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [multiple, open, selectedItems.length])

  function moveTray(direction: -1 | 1) {
    const tray = selectedTrayRef.current
    if (!tray) return
    tray.scrollBy({ left: direction * Math.max(180, tray.clientWidth * 0.72), behavior: 'smooth' })
  }

  const preview = previewItem ? (
    <div className="media-preview-backdrop">
      <section className="media-preview-dialog" role="dialog" aria-modal="true" aria-label={`${previewItem.name} preview`} onMouseDown={(event) => event.stopPropagation()}>
        <header className="media-preview-header">
          <div className="media-preview-title-wrap">
            <span className="media-preview-kind">{isVideo(previewItem) ? <Video size={14} /> : <ImageIcon size={14} />}{isVideo(previewItem) ? 'Video preview' : 'Image preview'}</span>
            <strong title={previewItem.name}>{previewItem.name}</strong>
          </div>
          <div className="media-preview-header-actions">
            <button type="button" className={`media-preview-select ${selected.has(previewItem.id) ? 'is-selected' : ''}`} onClick={() => toggle(previewItem)}>
              <Check size={16} /> {selected.has(previewItem.id) ? 'Selected' : 'Select'}
            </button>
            <button type="button" className="media-preview-close" aria-label="Close preview" onClick={() => setPreviewId(null)}><X size={20} /></button>
          </div>
        </header>
        <div className="media-preview-stage-row">
          <button type="button" className="media-preview-arrow" aria-label="Previous media" disabled={previewIndex <= 0} onClick={() => movePreview(-1)}><ChevronLeft /></button>
          <div className="media-preview-stage">
            {isVideo(previewItem) ? (
              <video key={previewItem.id} src={previewItem.playbackUrl || previewItem.url} poster={previewItem.thumbnailUrl || undefined} controls autoPlay playsInline preload="metadata" />
            ) : (
              <img src={previewItem.url} alt={previewItem.name} />
            )}
          </div>
          <button type="button" className="media-preview-arrow" aria-label="Next media" disabled={previewIndex < 0 || previewIndex >= previewItems.length - 1} onClick={() => movePreview(1)}><ChevronRight /></button>
        </div>
        <footer className="media-preview-footer">
          <div className="media-preview-details">
            <span>{previewIndex + 1} of {previewItems.length}</span>
            <span>{new Date(previewItem.createdAt).toLocaleDateString()}</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setPreviewId(null)}>Done</button>
        </footer>
      </section>
    </div>
  ) : null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Use existing ${copy.plural}`}
      subtitle={`Choose from ${copy.plural} uploaded through the Admin panel. Customer uploads and profile photos stay private.`}
      size="lg"
      className="media-library-modal"
      footer={
        <>
          <span className="media-library-selection-count">{selected.size} selected</span>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!selected.size} onClick={() => void Promise.resolve(onUse(selectedItems)).then(onClose)}>Done</button>
        </>
      }
    >
      <div className="media-library-toolbar">
        <label className="media-library-search">
          <Search size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search by ${copy.singular} name or tags`} autoFocus />
          {query ? <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button> : null}
        </label>
        <label className="media-library-date">
          <CalendarDays size={18} />
          <span>Upload date</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          {date ? <button type="button" aria-label="Clear date" onClick={() => setDate('')}><X size={16} /></button> : null}
        </label>
      </div>

      <div className="media-library-meta-row">
        <span>{total} {total === 1 ? copy.singular : copy.plural}</span>
        {multiple && items.length ? <label className="media-library-select-all"><input type="checkbox" checked={allPageSelected} onChange={togglePage} /><span>Select all on this page</span></label> : null}
      </div>

      {loading ? (
        <div className="media-library-state"><LoaderCircle className="spin" /><span>Loading {copy.plural}…</span></div>
      ) : error ? (
        <div className="media-library-state media-library-error"><ImageIcon /><span>{error}</span></div>
      ) : !items.length ? (
        <div className="media-library-state">{mediaType === 'video' ? <Video /> : <ImageIcon />}<strong>No {copy.plural} found</strong><span>Try clearing the search or date filter.</span></div>
      ) : (
        <div className="media-library-grid" role="listbox" aria-multiselectable={multiple}>
          {items.map((item) => {
            const itemSelected = selected.has(item.id)
            return (
              <div key={item.id} className={`media-library-card ${itemSelected ? 'is-selected' : ''}`} onClick={() => selectAfterSingleClick(item)} onDoubleClick={() => openPreview(item)} onKeyDown={(event) => handleCardKey(event, item)} role="option" aria-selected={itemSelected} aria-label={`${item.name}. Double-click to preview.`} tabIndex={0} title="Double-click to preview">
                <span className="media-library-image-frame">
                  <AssetThumbnail asset={item} />
                  {isVideo(item) ? <span className="media-library-video-badge"><Video size={12} /> Video</span> : null}
                  <span className="media-library-check"><Check size={15} /></span>
                </span>
                <span className="media-library-card-name" title={item.name}>{item.name}</span>
                <span className="media-library-tags" title={item.tags.join(', ')}>{item.tags.slice(0, 3).join(' · ')}</span>
                <span className="media-library-card-date">{new Date(item.createdAt).toLocaleDateString()}</span>
              </div>
            )
          })}
        </div>
      )}

      {pages > 1 ? <div className="media-library-pagination"><button type="button" className="btn btn-secondary" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {pages}</span><button type="button" className="btn btn-secondary" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>Next</button></div> : null}

      {multiple ? (
        <section className="media-library-selected-section" aria-label="Selected media">
          <div className="media-library-selected-heading"><strong>Selected</strong><span>{selected.size}</span></div>
          <div className={`media-library-selected-carousel ${trayCanGoBack ? 'can-go-back' : ''} ${trayCanGoForward ? 'can-go-forward' : ''}`}>
            <button type="button" className="media-library-tray-arrow" disabled={!trayCanGoBack} aria-label="Show previous selected media" onClick={() => moveTray(-1)}><ChevronLeft size={18} /></button>
            <div className="media-library-selected-viewport" ref={selectedTrayRef} onScroll={updateTrayNavigation}>
              <div className="media-library-selected-track">
                {selectedItems.length ? selectedItems.map((item) => <button key={item.id} type="button" className="media-library-selected-thumb" aria-label={`Preview ${item.name}`} onClick={() => openPreview(item)}><AssetThumbnail asset={item} />{isVideo(item) ? <Video size={14} /> : null}</button>) : <span className="media-library-selected-empty">Selected {copy.plural} will appear here.</span>}
              </div>
            </div>
            <button type="button" className="media-library-tray-arrow" disabled={!trayCanGoForward} aria-label="Show next selected media" onClick={() => moveTray(1)}><ChevronRight size={18} /></button>
          </div>
        </section>
      ) : null}
      {preview}
    </Modal>
  )
}
