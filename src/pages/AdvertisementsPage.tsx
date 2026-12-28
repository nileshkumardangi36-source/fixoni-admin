import { useAdmin } from '../adminContext'
import { useEffect, useState } from 'react'
import { Megaphone, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  createAd,
  deleteAd,
  fetchAds,
  publishAd,
  unpublishAd,
  updateAd,
  type Advertisement,
  type AdSlide,
  type CreateAdInput,
} from '../api/ads'
import { fetchCategories } from '../api/categories'
import { fetchActiveProducts } from '../api/products'
import { deleteImage, uploadImage } from '../api/uploads'
import { showToast } from '../components/Toast'
import { AdminSelect } from '../components/ui/AdminSelect'
import { ImageThumb } from '../components/products/ImageThumb'
import { ImageUploadZone } from '../components/products/ImageUploadZone'
import { CREATE_AD_EVENT } from '../layouts/AdminLayout'
import type { Category, Product } from '../types'

const PLACEMENT_LABELS: Record<Advertisement['placement'], string> = {
  home_hero: 'Homepage · Main banner',
  home_mid_strip: 'Homepage · Mid strip',
  home_above_recently_viewed: 'Homepage · Above Recently Viewed',
  home_below_recently_viewed: 'Homepage · Below Recently Viewed',
  category_top: 'Category · Top',
  cart_footer: 'Cart · Footer',
}

function statusLabel(status: Advertisement['status']) {
  return status === 'published' ? 'published' : 'unpublished'
}

function statusBadgeClass(status: Advertisement['status']) {
  return status === 'published' ? 'success' : 'warning'
}

export function AdvertisementsPage() {
  const { can } = useAdmin()
  const navigate = useNavigate()
  const [items, setItems] = useState<Advertisement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Advertisement | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await fetchAds()
      const sorted = [...result.data.items].sort((a, b) => {
        if (a.systemKey === 'home_main_banner') return -1
        if (b.systemKey === 'home_main_banner') return 1
        if (a.placement !== b.placement) return a.placement.localeCompare(b.placement)
        if ((a.sortOrder ?? 0) !== (b.sortOrder ?? 0)) return (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
        return (a.createdAt || '').localeCompare(b.createdAt || '')
      })
      setItems(sorted)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ads')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    const openCreate = () => setCreateOpen(true)
    window.addEventListener(CREATE_AD_EVENT, openCreate)
    return () => window.removeEventListener(CREATE_AD_EVENT, openCreate)
  }, [])

  function openCard(ad: Advertisement) {
    if (ad.systemKey === 'home_main_banner') {
      navigate('/advertisements/home-main-banner')
      return
    }
    setEditing(ad)
  }

  return (
    <>
      <div className="toolbar">
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>All advertisements</h2>
          <p className="muted-note" style={{ margin: '4px 0 0' }}>
            Create banners, manage content, and publish to the customer app.
          </p>
        </div>
      </div>

      {error ? <p className="form-error page-error">{error}</p> : null}

      {loading ? (
        <div className="empty-state panel">
          <p>Loading advertisements…</p>
        </div>
      ) : (
        <div className="ads-card-grid">
          {items.map((ad) => (
            <button
              key={ad.id}
              type="button"
              className={`ads-card ${ad.systemKey ? 'system' : ''}`}
              disabled={!can('advertisements.edit')} onClick={() => openCard(ad)}
            >
              <div className="ads-card-top">
                <span className="ads-card-icon">
                  <Megaphone size={18} />
                </span>
                <span className={`badge ${statusBadgeClass(ad.status)}`}>
                  {statusLabel(ad.status)}
                </span>
              </div>
              <h3>{ad.name}</h3>
              {ad.systemKey ? (
                <p className="ads-card-meta system-tag">System · Home Main Banner</p>
              ) : (
                <p className="ads-card-meta">{PLACEMENT_LABELS[ad.placement]}</p>
              )}
              <div className="ads-card-footer">
                <span>{ad.format.replaceAll('_', ' ')}</span>
                <span>{ad.slideMode} slide</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {createOpen ? (
        <CreateAdModal
          onClose={() => setCreateOpen(false)}
          onCreated={(ad) => {
            setItems((prev) => {
              const rest = prev.filter((item) => item.id !== ad.id)
              const system = rest.filter((item) => item.systemKey)
              const others = rest.filter((item) => !item.systemKey)
              return [...system, ad, ...others]
            })
            setCreateOpen(false)
            setEditing(ad)
            showToast('Ad created as unpublished draft', 'success')
          }}
        />
      ) : null}

      {editing ? (
        <AdContentModal
          ad={editing}
          onClose={() => {
            setEditing(null)
            load()
          }}
          onUpdated={(ad) => {
            setItems((prev) => prev.map((item) => (item.id === ad.id ? ad : item)))
            setEditing(ad)
          }}
          onDeleted={(id) => {
            setItems((prev) => prev.filter((item) => item.id !== id))
            setEditing(null)
            showToast('Advertisement deleted', 'info')
          }}
        />
      ) : null}
    </>
  )
}

function CreateAdModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (ad: Advertisement) => void
}) {
  const [name, setName] = useState('')
  const [format, setFormat] = useState<CreateAdInput['format']>('image_banner')
  const [placement, setPlacement] = useState<Advertisement['placement']>('home_mid_strip')
  const [size, setSize] = useState<Advertisement['size']>('strip')
  const [slideMode, setSlideMode] = useState<Advertisement['slideMode']>('manual')
  const [intervalMs, setIntervalMs] = useState('3500')
  const [categoryId, setCategoryId] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchCategories()
      .then((result) => setCategories(result.data.items))
      .catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim()) return setError('Name is required')
    if (placement === 'category_top' && !categoryId) {
      return setError('Select which category this ad should appear on')
    }
    setSaving(true)
    try {
      const result = await createAd({
        name: name.trim(),
        format,
        placement,
        size,
        slideMode,
        intervalMs: Number(intervalMs) || 3500,
        categoryId: placement === 'category_top' ? categoryId : undefined,
      })
      onCreated(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create ad')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Create Ads</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form className="modal-body" onSubmit={handleSubmit}>
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Summer sale strip" />
          </label>
          <label className="field">
            <span>Format</span>
            <AdminSelect
              aria-label="Ad format"
              value={format}
              onChange={(next) => setFormat(next as CreateAdInput['format'])}
              options={[
                { value: 'image_banner', label: 'Image banner' },
                { value: 'image_strip', label: 'Image strip' },
              ]}
            />
          </label>
          <label className="field">
            <span>Placement</span>
            <AdminSelect
              aria-label="Ad placement"
              value={placement}
              onChange={(next) => {
                const value = next as Advertisement['placement']
                setPlacement(value)
                if (value !== 'category_top') setCategoryId('')
              }}
              options={[
                { value: 'home_hero', label: 'Homepage · Main banner area' },
                { value: 'home_mid_strip', label: 'Homepage · Mid strip' },
                { value: 'home_above_recently_viewed', label: 'Above Recently Viewed' },
                { value: 'home_below_recently_viewed', label: 'Below Recently Viewed' },
                { value: 'category_top', label: 'Category · Top' },
                { value: 'cart_footer', label: 'Cart · Footer' },
              ]}
            />
          </label>
          {placement === 'category_top' ? (
            <label className="field">
              <span>Show on category</span>
              <AdminSelect
                aria-label="Show on category"
                value={categoryId}
                onChange={setCategoryId}
                placeholder="Select category"
                options={[
                  { value: '', label: 'Select category' },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </label>
          ) : null}
          <label className="field">
            <span>Size</span>
            <AdminSelect
              aria-label="Ad size"
              value={size}
              onChange={(next) => setSize(next as Advertisement['size'])}
              options={[
                { value: 'hero', label: 'Hero (≈360×190)' },
                { value: 'strip', label: 'Strip (full × 72)' },
                { value: 'banner_md', label: 'Medium banner' },
              ]}
            />
          </label>
          <label className="field">
            <span>Content sliding</span>
            <AdminSelect
              aria-label="Content sliding"
              value={slideMode}
              onChange={(next) => setSlideMode(next as Advertisement['slideMode'])}
              options={[
                { value: 'none', label: 'No sliding (single)' },
                { value: 'manual', label: 'Finger sliding' },
                { value: 'auto', label: 'Auto slide' },
              ]}
            />
          </label>
          {slideMode === 'auto' ? (
            <label className="field">
              <span>Auto interval (ms)</span>
              <input type="number" min={1000} value={intervalMs} onChange={(e) => setIntervalMs(e.target.value)} />
            </label>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AdContentModal({
  ad,
  onClose,
  onUpdated,
  onDeleted,
}: {
  ad: Advertisement
  onClose: () => void
  onUpdated: (ad: Advertisement) => void
  onDeleted: (id: string) => void
}) {
  const { can } = useAdmin()
  const [slides, setSlides] = useState<AdSlide[]>(ad.slides || [])
  const [name, setName] = useState(ad.name)
  const [slideMode, setSlideMode] = useState(ad.slideMode)
  const [categoryId, setCategoryId] = useState(ad.categoryId || '')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])

  useEffect(() => {
    Promise.all([fetchActiveProducts({ limit: 200 }), fetchCategories()])
      .then(([p, c]) => {
        setProducts(p.data.items)
        setCategories(c.data.items)
      })
      .catch(() => {})
  }, [])

  async function handleFiles(files?: FileList | File[] | null) {
    if (!files || (Array.isArray(files) ? files.length === 0 : files.length === 0)) return
    setUploading(true)
    setError('')
    try {
      const next = [...slides]
      for (const file of Array.from(files)) {
        const result = await uploadImage(file, 'ads')
        next.push({ imageUrl: result.data.url, link: { type: 'none', value: '' } })
      }
      setSlides(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function saveDraft() {
    if (ad.placement === 'category_top' && !categoryId) {
      setError('Select which category this ad should appear on')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await updateAd(ad.id, {
        name: name.trim() || ad.name,
        slides,
        slideMode,
        status: 'draft',
        categoryId: ad.placement === 'category_top' ? categoryId : null,
      })
      onUpdated(result.data)
      showToast('Draft saved · marked unpublished', 'success')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function handlePublish() {
    if (ad.placement === 'category_top' && !categoryId) {
      setError('Select which category this ad should appear on')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateAd(ad.id, {
        name: name.trim() || ad.name,
        slides,
        slideMode,
        categoryId: ad.placement === 'category_top' ? categoryId : null,
      })
      const result = await publishAd(ad.id)
      onUpdated(result.data)
      showToast('Advertisement published to the app', 'success')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleUnpublish() {
    setSaving(true)
    try {
      const result = await unpublishAd(ad.id)
      onUpdated(result.data)
      showToast('Advertisement unpublished', 'info')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unpublish failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete “${ad.name}”? This cannot be undone.`)) return
    setSaving(true)
    try {
      await deleteAd(ad.id)
      onDeleted(ad.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-card-lg modal-card-fixed" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Edit ad content</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-form-layout">
          <div className="modal-scroll">
            <label className="field">
              <span>Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <p className="muted-note">{PLACEMENT_LABELS[ad.placement]}</p>
            {ad.placement === 'category_top' ? (
              <label className="field">
                <span>Show on category</span>
                <AdminSelect
                  aria-label="Show on category"
                  value={categoryId}
                  onChange={setCategoryId}
                  placeholder="Select category"
                  options={[
                    { value: '', label: 'Select category' },
                    ...categories.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </label>
            ) : null}
            <label className="field">
              <span>Sliding</span>
              <AdminSelect
                aria-label="Sliding"
                value={slideMode}
                onChange={(next) => setSlideMode(next as Advertisement['slideMode'])}
                options={[
                  { value: 'none', label: 'No sliding' },
                  { value: 'manual', label: 'Finger sliding' },
                  { value: 'auto', label: 'Auto slide' },
                ]}
              />
            </label>

            <div className="field">
              <span>Images</span>
              <div className="thumb-grid">
                {slides.map((slide, index) => (
                  <div className="ad-slide-editor" key={`${slide.imageUrl}-${index}`}>
                    {slide.imageUrl ? (
                      <ImageThumb
                        url={slide.imageUrl}
                        alt=""
                        onDeleted={() => setSlides((prev) => prev.filter((_, i) => i !== index))}
                      />
                    ) : (
                      <div className="image-fallback">No image</div>
                    )}
                    <button
                      type="button"
                      className="btn btn-danger-ghost"
                      onClick={() => {
                        const url = slide.imageUrl
                        setSlides((prev) => prev.filter((_, i) => i !== index))
                        if (url) void deleteImage(url).catch(() => {})
                      }}
                    >
                      Remove slide
                    </button>
                    <label className="field">
                      <span>Link type</span>
                      <AdminSelect
                        aria-label="Link type"
                        value={slide.link.type}
                        onChange={(next) =>
                          setSlides((prev) =>
                            prev.map((s, i) =>
                              i === index
                                ? {
                                    ...s,
                                    link: {
                                      type: next as AdSlide['link']['type'],
                                      value: '',
                                    },
                                  }
                                : s,
                            ),
                          )
                        }
                        options={[
                          { value: 'none', label: 'None' },
                          { value: 'product', label: 'Product' },
                          { value: 'category', label: 'Category' },
                          { value: 'url', label: 'External URL' },
                        ]}
                      />
                    </label>
                    {slide.link.type === 'product' ? (
                      <label className="field">
                        <span>Product</span>
                        <AdminSelect
                          aria-label="Linked product"
                          value={slide.link.value}
                          onChange={(next) =>
                            setSlides((prev) =>
                              prev.map((s, i) =>
                                i === index ? { ...s, link: { ...s.link, value: next } } : s,
                              ),
                            )
                          }
                          placeholder="Select product"
                          options={[
                            { value: '', label: 'Select product' },
                            ...products.map((p) => ({ value: p.id, label: p.name })),
                          ]}
                        />
                      </label>
                    ) : null}
                    {slide.link.type === 'category' ? (
                      <label className="field">
                        <span>Category</span>
                        <AdminSelect
                          aria-label="Linked category"
                          value={slide.link.value}
                          onChange={(next) =>
                            setSlides((prev) =>
                              prev.map((s, i) =>
                                i === index ? { ...s, link: { ...s.link, value: next } } : s,
                              ),
                            )
                          }
                          placeholder="Select category"
                          options={[
                            { value: '', label: 'Select category' },
                            ...categories.map((c) => ({ value: c.id, label: c.name })),
                          ]}
                        />
                      </label>
                    ) : null}
                    {slide.link.type === 'url' ? (
                      <label className="field">
                        <span>URL</span>
                        <input
                          value={slide.link.value}
                          onChange={(e) =>
                            setSlides((prev) =>
                              prev.map((s, i) =>
                                i === index ? { ...s, link: { ...s.link, value: e.target.value } } : s,
                              ),
                            )
                          }
                          placeholder="https://"
                        />
                      </label>
                    ) : null}
                  </div>
                ))}
                <ImageUploadZone
                  multiple
                  uploading={uploading}
                  variant="panel"
                  label="Add slide images"
                  hint="Drag & drop or click · large images auto-compress"
                  onFiles={handleFiles}
                  onExisting={(assets) => setSlides((current) => [
                    ...current,
                    ...assets.map((asset) => ({ imageUrl: asset.url, link: { type: 'none' as const, value: '' } })),
                  ])}
                />
              </div>
            </div>
            {error ? <p className="form-error">{error}</p> : null}
          </div>
          <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
            <button type="button" className="btn btn-danger-ghost" hidden={!can('advertisements.delete')} onClick={handleDelete} disabled={saving}>
              Delete
            </button>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Close
              </button>
              <button type="button" className="btn btn-ghost" onClick={saveDraft} disabled={saving || uploading}>
                Save draft
              </button>
              {ad.status === 'published' ? (
                <button type="button" className="btn btn-ghost" onClick={handleUnpublish} disabled={saving}>
                  Unpublish
                </button>
              ) : null}
              <button type="button" className="btn btn-primary" onClick={handlePublish} disabled={saving || uploading}>
                Publish
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
