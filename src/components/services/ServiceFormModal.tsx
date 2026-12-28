import { useAdmin } from '../../adminContext'
import { useEffect, useState, type FormEvent } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { createServiceCategory } from '../../api/serviceCategories'
import { uploadImage, uploadVideo } from '../../api/uploads'
import { showToast } from '../Toast'
import { ImageThumb } from '../products/ImageThumb'
import { ImageUploadZone } from '../products/ImageUploadZone'
import { ServiceCardPhoto } from './ServiceCardPhoto'
import { AdminSelect } from '../ui/AdminSelect'
import { RichTextEditor } from '../ui/RichTextEditor'
import type {
  ServiceCategory,
  ServiceDetailsField,
  TechnicianService,
  TechnicianServiceInput,
} from '../../types'
import {
  ServiceDetailsSchemaModal,
  TYPE3_FIXED_FIELDS_NOTE,
} from './ServiceDetailsSchemaModal'

const MAX_VIDEO_BYTES = 40 * 1024 * 1024

type ServiceTypeNum = 1 | 2 | 3

function resolveServiceType(service?: TechnicianService | null): ServiceTypeNum {
  if (service?.serviceType === 2 || service?.serviceType === 3 || service?.serviceType === 1) {
    return service.serviceType
  }
  if (service?.fulfillmentType === 'WORKSHOP_TO_CUSTOMER') return 2
  if (service?.fulfillmentType === 'CUSTOMER_TO_WORKSHOP') return 3
  return 1
}

function fulfillmentFromServiceType(t: ServiceTypeNum): string {
  if (t === 2) return 'WORKSHOP_TO_CUSTOMER'
  if (t === 3) return 'CUSTOMER_TO_WORKSHOP'
  return 'HOME_VISIT'
}

type Props = {
  service?: TechnicianService | null
  categories: ServiceCategory[]
  onCategoriesChange: (items: ServiceCategory[]) => void
  onClose: () => void
  onSaved: (service: TechnicianService) => void
  onDeleted?: (id: string) => void
  onCreate: (payload: TechnicianServiceInput) => Promise<TechnicianService>
  onUpdate: (id: string, payload: TechnicianServiceInput) => Promise<TechnicianService>
  onDelete?: (id: string) => Promise<void>
}

export function ServiceFormModal({
  service,
  categories,
  onCategoriesChange,
  onClose,
  onSaved,
  onDeleted,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const { can } = useAdmin()
  const isEdit = Boolean(service)

  const [name, setName] = useState(service?.name || '')
  const [description, setDescription] = useState(service?.description || '')
  const [iconUrl, setIconUrl] = useState(service?.iconUrl || '')
  const [gridImageUrl, setGridImageUrl] = useState(service?.gridImageUrl || '')
  const [uploadingGrid, setUploadingGrid] = useState(false)
  const [bannerUrl, setBannerUrl] = useState(service?.bannerUrl || '')
  const [videoUrl, setVideoUrl] = useState(service?.videoUrl || '')
  const [price, setPrice] = useState(String(service?.price ?? ''))
  const [discountPrice, setDiscountPrice] = useState(
    service?.discountPrice == null ? '' : String(service.discountPrice),
  )
  const [displayOrder, setDisplayOrder] = useState(String(service?.displayOrder ?? 0))
  const [categoryId, setCategoryId] = useState(service?.category?.id || '')
  const [serviceType, setServiceType] = useState<ServiceTypeNum>(() => resolveServiceType(service))
  const [previousServiceType, setPreviousServiceType] = useState<ServiceTypeNum>(() =>
    resolveServiceType(service),
  )
  const [serviceDetailsSchema, setServiceDetailsSchema] = useState<ServiceDetailsField[]>(
    () =>
      resolveServiceType(service) === 2
        ? (service?.serviceDetailsSchema || []).map((f) => ({ ...f }))
        : [],
  )
  const [schemaModalOpen, setSchemaModalOpen] = useState(false)
  const [subServices, setSubServices] = useState<string[]>(
    service?.subServices?.length ? service.subServices.map((s) => s.name) : [''],
  )
  const [isActive, setIsActive] = useState(service?.isActive !== false)
  const [uploadingIcon, setUploadingIcon] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [creatingCategory, setCreatingCategory] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !deleting && !schemaModalOpen) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, saving, deleting, schemaModalOpen])

  function selectServiceType(next: ServiceTypeNum) {
    if (next === 2) {
      setPreviousServiceType(serviceType)
      setServiceType(2)
      setSchemaModalOpen(true)
      return
    }
    setServiceType(next)
    setServiceDetailsSchema([])
  }

  async function handleUpload(kind: 'icon' | 'banner' | 'grid', files: FileList | File[]) {
    const file = Array.from(files)[0]
    if (!file) return
    const setUploading = kind === 'grid' ? setUploadingGrid : kind === 'icon' ? setUploadingIcon : setUploadingBanner
    setUploading(true)
    setError('')
    try {
      const result = await uploadImage(file, 'technician-services')
      if (kind === 'icon') setIconUrl(result.data.url)
      else if (kind === 'grid') setGridImageUrl(result.data.url)
      else setBannerUrl(result.data.url)
      showToast(`${kind === 'icon' ? 'Icon' : kind === 'grid' ? 'Card photo' : 'Banner'} uploaded`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      setUploading(false)
    }
  }

  async function handleVideoUpload(files: FileList | File[]) {
    const file = Array.from(files)[0]
    if (!file) return
    if (!file.type.startsWith('video/')) {
      const message = 'Select a video file (MP4 or WebM)'
      setError(message)
      showToast(message, 'error')
      return
    }
    if (file.size > MAX_VIDEO_BYTES) {
      const message = 'Video is too large. Maximum size is 40MB'
      setError(message)
      showToast(message, 'error')
      return
    }
    setUploadingVideo(true)
    setError('')
    try {
      const result = await uploadVideo(file, 'technician-services/videos')
      setVideoUrl(result.data.url)
      showToast('Video uploaded')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Video upload failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      setUploadingVideo(false)
    }
  }

  function updateSub(index: number, value: string) {
    setSubServices((prev) => prev.map((item, i) => (i === index ? value : item)))
  }

  function addSubRow() {
    setSubServices((prev) => [...prev, ''])
  }

  function removeSubRow(index: number) {
    setSubServices((prev) => {
      if (prev.length <= 1) return ['']
      return prev.filter((_, i) => i !== index)
    })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Service name is required')
      return
    }
    const parsedPrice = Number(price)
    const parsedDiscount = discountPrice.trim() === '' ? null : Number(discountPrice)
    const parsedOrder = Number(displayOrder)
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Enter a valid non-negative price')
      return
    }
    if (
      parsedDiscount !== null &&
      (!Number.isFinite(parsedDiscount) ||
        parsedDiscount < 0 ||
        parsedDiscount >= parsedPrice)
    ) {
      setError('Discount price must be lower than the regular price')
      return
    }
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0) {
      setError('Display order must be a non-negative whole number')
      return
    }
    if (serviceType === 2 && serviceDetailsSchema.length === 0) {
      setError('Service type 2 needs at least one Service Details field')
      setSchemaModalOpen(true)
      return
    }

    const payload: TechnicianServiceInput = {
      name: trimmedName,
      description: description.trim(),
      iconUrl: iconUrl.trim(),
      bannerUrl: bannerUrl.trim(),
      gridImageUrl: gridImageUrl.trim(),
      videoUrl: videoUrl.trim(),
      price: parsedPrice,
      discountPrice: parsedDiscount,
      displayOrder: parsedOrder,
      subServices: subServices.map((s) => ({ name: s.trim() })).filter((s) => s.name),
      categoryId: categoryId || null,
      serviceType,
      fulfillmentType: fulfillmentFromServiceType(serviceType),
      homeServiceType: serviceType === 1 ? 'provided' : 'not_provided',
      serviceDetailsSchema: serviceType === 2 ? serviceDetailsSchema : [],
      isActive,
    }

    setSaving(true)
    setError('')
    try {
      const saved =
        isEdit && service ? await onUpdate(service.id, payload) : await onCreate(payload)
      onSaved(saved)
      showToast(isEdit ? 'Service updated' : 'Service added')
      onClose()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Save failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!service || !onDelete) return
    const confirmed = window.confirm(`Delete “${service.name}”? This cannot be undone.`)
    if (!confirmed) return
    setDeleting(true)
    setError('')
    try {
      await onDelete(service.id)
      onDeleted?.(service.id)
      showToast('Service deleted')
      onClose()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Delete failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      setDeleting(false)
    }
  }

  const busy = saving || deleting || uploadingIcon || uploadingBanner || uploadingGrid || uploadingVideo

  return (
    <div className="modal-overlay" role="presentation">
      <div
        className="modal-card modal-card-lg modal-card-fixed service-modal-card"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{isEdit ? 'Edit service' : 'Add service'}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <form className="modal-form-layout" onSubmit={handleSubmit}>
          <div className="modal-scroll">
            <div className="modal-body">
            {error ? <p className="form-error">{error}</p> : null}

            <div className="service-form-grid">
              <label className="field">
                <span>Service name *</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. AC Installation"
                  required
                />
              </label>

              <label className="field">
                <span>Category</span>
                <div className="service-category-row">
                  <AdminSelect
                    value={categoryId}
                    onChange={setCategoryId}
                    options={[
                      { value: '', label: 'No category' },
                      ...categories.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    hidden={!can('services.categories')} disabled={creatingCategory}
                    onClick={async () => {
                      const raw = window.prompt('New category name')
                      if (!raw?.trim()) return
                      setCreatingCategory(true)
                      try {
                        const result = await createServiceCategory({
                          name: raw.trim(),
                          image: '',
                        })
                        onCategoriesChange([...categories, result.data])
                        setCategoryId(result.data.id)
                        showToast('Category added')
                      } catch (err) {
                        const message =
                          err instanceof Error ? err.message : 'Could not add category'
                        setError(message)
                        showToast(message, 'error')
                      } finally {
                        setCreatingCategory(false)
                      }
                    }}
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>
              </label>

              <fieldset className="field service-home-type-field">
                <legend>Service type *</legend>
                <p className="muted-note service-field-hint">
                  Type 1 = home visit · Type 2 = workshop build + delivery · Type 3 = repair
                  pickup/return
                </p>
                <div className="service-home-type-options" role="radiogroup" aria-label="Service type">
                  <label
                    className={`service-home-type-option ${serviceType === 1 ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="serviceType"
                      value="1"
                      checked={serviceType === 1}
                      onChange={() => selectServiceType(1)}
                    />
                    <span className="service-home-type-copy">
                      <strong>Service type 1 — Home visit</strong>
                      <span>Provider visits customer · no delivery agent</span>
                    </span>
                  </label>
                  <label
                    className={`service-home-type-option ${serviceType === 2 ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="serviceType"
                      value="2"
                      checked={serviceType === 2}
                      onChange={() => selectServiceType(2)}
                    />
                    <span className="service-home-type-copy">
                      <strong>Service type 2 — Workshop + delivery</strong>
                      <span>Build at workshop · one-way delivery to customer</span>
                    </span>
                  </label>
                  <label
                    className={`service-home-type-option ${serviceType === 3 ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="serviceType"
                      value="3"
                      checked={serviceType === 3}
                      onChange={() => selectServiceType(3)}
                    />
                    <span className="service-home-type-copy">
                      <strong>Service type 3 — Repair loop</strong>
                      <span>Pickup → workshop → return delivery · fixed customer fields</span>
                    </span>
                  </label>
                </div>

                {serviceType === 2 ? (
                  <div className="service-type-extra">
                    <p className="muted-note">
                      {serviceDetailsSchema.length
                        ? `${serviceDetailsSchema.length} Service Details field(s) configured.`
                        : 'No Service Details fields yet.'}
                    </p>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setSchemaModalOpen(true)}
                    >
                      {serviceDetailsSchema.length ? 'Edit fields' : 'Add fields'}
                    </button>
                  </div>
                ) : null}

                {serviceType === 3 ? (
                  <div className="service-type-extra service-type-fixed-note">
                    <p className="muted-note">Fixed customer fields (not editable here):</p>
                    <ul>
                      {TYPE3_FIXED_FIELDS_NOTE.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </fieldset>

              <RichTextEditor
                label="Service description"
                value={description}
                onChange={setDescription}
                placeholder="Explain what is included, benefits, and important details"
              />

              <div className="service-pricing-grid">
                <label className="field">
                  <span>Regular price (₹) *</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 799"
                    required
                  />
                </label>
                <label className="field">
                  <span>Discount price (₹)</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    placeholder="Optional, e.g. 599"
                  />
                </label>
                <label className="field">
                  <span>Display order</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                    placeholder="0"
                  />
                </label>
              </div>

              <div className="service-media-fields">
                <div className="field">
                  <span>Icon image</span>
                  {iconUrl ? (
                    <ImageThumb url={iconUrl} alt="Service icon" onDeleted={() => setIconUrl('')} />
                  ) : null}
                  <ImageUploadZone
                    uploading={uploadingIcon}
                    label={iconUrl ? 'Replace icon' : 'Upload icon'}
                    onFiles={(files) => handleUpload('icon', files)}
                    onExisting={(assets) => setIconUrl(assets[0]?.url || iconUrl)}
                  />
                </div>

                <div className="field">
                  <span>Service card photo · All services and Categories</span>
                  <ServiceCardPhoto
                    value={gridImageUrl}
                    artwork={{ bannerUrl, detailImageUrl: service?.detailImageUrl || '', iconUrl }}
                    uploading={uploadingGrid}
                    disabled={saving || deleting}
                    onChange={setGridImageUrl}
                    onUpload={files => handleUpload('grid', files)}
                  />
                </div>
                <div className="field">
                  <span>Banner image</span>
                  {bannerUrl ? (
                    <ImageThumb
                      url={bannerUrl}
                      alt="Service banner"
                      className="thumb-service-banner"
                      onDeleted={() => setBannerUrl('')}
                    />
                  ) : null}
                  <ImageUploadZone
                    uploading={uploadingBanner}
                    label={bannerUrl ? 'Replace banner' : 'Upload banner'}
                    variant="panel"
                    className="upload-service-banner"
                    hint="JPG, PNG, WebP, GIF, AVIF, HEIC · drag & drop or click"
                    onFiles={(files) => handleUpload('banner', files)}
                    onExisting={(assets) => setBannerUrl(assets[0]?.url || bannerUrl)}
                  />
                  <p className="muted-note service-field-hint">
                    Proper size: <strong>680×410 px</strong> · aspect ratio <strong>5:3</strong>
                  </p>
                </div>

                <div className="field">
                  <span>Service video (optional)</span>
                  {videoUrl ? (
                    <ImageThumb
                      url={videoUrl}
                      kind="video"
                      alt="Service video"
                      className="thumb-service-banner"
                      onDeleted={() => setVideoUrl('')}
                    />
                  ) : (
                    <ImageUploadZone
                      uploading={uploadingVideo}
                      label="Upload video"
                      variant="panel"
                      accept="video"
                      className="upload-service-banner"
                      hint="MP4, WebM · optional · max 40MB"
                      onFiles={handleVideoUpload}
                      onExisting={(assets) => {
                        const asset = assets[0]
                        if (asset) setVideoUrl(asset.playbackUrl || asset.url)
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="field">
                <div className="field-row-between">
                  <span>Sub-services</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={addSubRow}>
                    <Plus size={14} /> Add
                  </button>
                </div>
                <div className="subservice-list">
                  {subServices.map((item, index) => (
                    <div key={`sub-${index}`} className="subservice-row">
                      <input
                        value={item}
                        onChange={(e) => updateSub(index, e.target.value)}
                        placeholder={`Sub-service ${index + 1}`}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => removeSubRow(index)}
                        aria-label="Remove sub-service"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {isEdit ? (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>Active (visible in Service Partner app)</span>
                </label>
              ) : null}
            </div>
          </div>
          </div>

          <div className="modal-footer service-modal-footer">
            {isEdit && onDelete ? (
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={handleDelete}
                disabled={busy}
              >
                <Trash2 size={16} />
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            ) : (
              <span />
            )}
            <div className="service-modal-footer-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'ADD'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {schemaModalOpen ? (
        <ServiceDetailsSchemaModal
          initialFields={serviceDetailsSchema}
          onSave={(fields) => {
            setServiceDetailsSchema(fields)
            setServiceType(2)
            setSchemaModalOpen(false)
            showToast('Service Details fields saved')
          }}
          onCancel={() => {
            setSchemaModalOpen(false)
            if (serviceDetailsSchema.length === 0) {
              const revert = previousServiceType === 2 ? 1 : previousServiceType
              setServiceType(revert)
              showToast('Service type 2 cancelled — type reverted', 'error')
            }
          }}
        />
      ) : null}
    </div>
  )
}
