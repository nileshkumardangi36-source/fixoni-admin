import { useAdmin } from '../../adminContext'
import { useEffect, useMemo, useRef, useState } from 'react'
import { API_KEY, authHeaders, buildUrl } from '../../api/client'
import { Plus, Trash2, TicketPercent, X } from 'lucide-react'
import { deleteImage, uploadImage } from '../../api/uploads'
import type { Brand, Category, ColorVariant, Product, ProductCoupon, ProductInput } from '../../types'
import { showLoadingToast, showToast } from '../Toast'
import { AdminSelect } from '../ui/AdminSelect'
import { RichTextEditor } from '../ui/RichTextEditor'
import { EntityMiniModal } from './EntityMiniModal'
import {
  ProductCouponEditorModal,
  type CouponDraft,
} from './ProductCouponEditorModal'
import { SortableImageGrid } from './SortableImageGrid'

/** Best-effort save when the browser tab is closing (cannot await). */
function flushProductKeepalive(path: string, method: 'POST' | 'PUT', payload: ProductInput) {
  const url = buildUrl(path)
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...authHeaders(),
    'Content-Type': 'application/json',
  }
  if (API_KEY) headers['x-api-key'] = API_KEY
  try {
    void fetch(url, {
      method,
      headers,
      body: JSON.stringify(payload),
      keepalive: true,
    })
  } catch {
    // Tab is unloading — ignore.
  }
}

type Props = {
  product?: Product | null
  categories: Category[]
  brands: Brand[]
  tagSuggestions: string[]
  onClose: () => void
  onSaved: (product: Product) => void
  onCreate: (payload: ProductInput) => Promise<Product>
  onUpdate: (id: string, payload: ProductInput) => Promise<Product>
  onCategoriesChange: (items: Category[]) => void
  onBrandsChange: (items: Brand[]) => void
}

type ColorDraft = {
  name: string
  hex: string
  price: string
  images: string[]
}

const emptyColor = (): ColorDraft => ({ name: '', hex: '#000000', price: '', images: [] })

function couponToDraft(c: ProductCoupon): CouponDraft {
  return {
    id: c.id,
    code: c.code || '',
    title: c.title || '',
    description: c.description || '',
    discountType: c.discountType === 'flat' ? 'flat' : 'percent',
    discountValue: c.discountValue != null ? String(c.discountValue) : '',
    visibility: c.visibility === 'hidden' ? 'hidden' : 'unhidden',
    minOrderAmount: String(c.minOrderAmount ?? 0),
    maxDiscount: c.maxDiscount != null ? String(c.maxDiscount) : '',
    isActive: c.isActive !== false,
  }
}

export function ProductFormModal({
  product,
  categories,
  brands,
  tagSuggestions,
  onClose,
  onSaved,
  onCreate,
  onUpdate,
  onCategoriesChange,
  onBrandsChange,
}: Props) {
  const { can } = useAdmin()
  const isEdit = Boolean(product)

  const [name, setName] = useState(product?.name || '')
  const [description, setDescription] = useState(product?.description || '')
  const [price, setPrice] = useState(product ? String(product.price) : '')
  const [mrp, setMrp] = useState(product?.mrp != null ? String(product.mrp) : '')
  const [stock, setStock] = useState(product ? String(product.stock) : '0')
  const [status, setStatus] = useState<'active' | 'draft'>(product?.status || 'active')
  const [images, setImages] = useState<string[]>(product?.images || [])
  const [categoryId, setCategoryId] = useState(product?.category?.id || '')
  const [brandId, setBrandId] = useState(product?.brand?.id || '')
  const [tags, setTags] = useState<string[]>(product?.tags || [])
  const [tagInput, setTagInput] = useState('')
  const [colors, setColors] = useState<ColorDraft[]>(
    product?.colors?.length
      ? product.colors.map((c) => ({
          name: c.name,
          hex: c.hex || '#000000',
          price: c.price != null ? String(c.price) : '',
          images: [...c.images],
        }))
      : [],
  )
  const [coupons, setCoupons] = useState<CouponDraft[]>(
    product?.coupons?.length ? product.coupons.map(couponToDraft) : [],
  )
  const [couponEditor, setCouponEditor] = useState<{ index: number | null } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [entityModal, setEntityModal] = useState<'category' | 'brand' | null>(null)
  const [closePrompt, setClosePrompt] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const closedRef = useRef(false)
  const flushLockRef = useRef(false)
  const isDirtyRef = useRef(false)
  const uploadingRef = useRef(false)
  const pendingAutoDraftCloseRef = useRef(false)
  const pendingDraftToastRef = useRef<string | null>(null)
  const draftPayloadRef = useRef<ProductInput | null>(null)
  const editIdRef = useRef<string | null>(product?.id || null)

  const filteredTagSuggestions = useMemo(() => {
    const q = tagInput.trim().toLowerCase()
    return tagSuggestions
      .filter((tag) => !tags.includes(tag))
      .filter((tag) => !q || tag.includes(q))
      .slice(0, 8)
  }, [tagInput, tagSuggestions, tags])

  const isDirty = useMemo(() => {
    if (isEdit) {
      return (
        name !== (product?.name || '') ||
        description !== (product?.description || '') ||
        price !== (product ? String(product.price) : '') ||
        mrp !== (product?.mrp != null ? String(product.mrp) : '') ||
        stock !== (product ? String(product.stock) : '0') ||
        status !== (product?.status || 'active') ||
        categoryId !== (product?.category?.id || '') ||
        brandId !== (product?.brand?.id || '') ||
        JSON.stringify(images) !== JSON.stringify(product?.images || []) ||
        JSON.stringify(tags) !== JSON.stringify(product?.tags || []) ||
        JSON.stringify(colors) !==
          JSON.stringify(
            product?.colors?.map((c) => ({
              name: c.name,
              hex: c.hex || '#000000',
              price: c.price != null ? String(c.price) : '',
              images: c.images,
            })) || [],
          ) ||
        JSON.stringify(coupons) !==
          JSON.stringify(product?.coupons?.length ? product.coupons.map(couponToDraft) : [])
      )
    }

    return Boolean(
      name.trim() ||
        description.trim() ||
        price.trim() ||
        mrp.trim() ||
        Number(stock || 0) !== 0 ||
        images.length ||
        categoryId ||
        brandId ||
        tags.length ||
        colors.length ||
        coupons.length,
    )
  }, [
    isEdit,
    product,
    name,
    description,
    price,
    mrp,
    stock,
    status,
    images,
    categoryId,
    brandId,
    tags,
    colors,
    coupons,
  ])

  function requestClose() {
    if (saving || discarding || flushLockRef.current) return
    if (!isDirty) {
      closedRef.current = true
      onClose()
      return
    }
    // New product: anything typed/uploaded auto-saves as draft on close.
    if (!isEdit) {
      if (uploading) {
        pendingAutoDraftCloseRef.current = true
        pendingDraftToastRef.current = showLoadingToast('Finishing upload, then saving as draft…', {
          id: pendingDraftToastRef.current || 'product-draft-upload',
        })
        return
      }
      void persist('draft', { autoCloseDraft: true })
      return
    }
    setClosePrompt(true)
  }

  useEffect(() => {
    if (uploading || !pendingAutoDraftCloseRef.current || isEdit || !isDirty) return
    if (saving || discarding || flushLockRef.current) return
    pendingAutoDraftCloseRef.current = false
    void persist('draft', { autoCloseDraft: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploading, isDirty, isEdit, saving, discarding])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (closePrompt) setClosePrompt(false)
        else requestClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closePrompt, isDirty, saving, discarding, isEdit])

  // If the browser tab/window is closed mid-form, still persist a draft.
  useEffect(() => {
    function flushOnUnload() {
      if (closedRef.current || flushLockRef.current) return
      if (!isDirtyRef.current || uploadingRef.current) return
      const payload = draftPayloadRef.current
      if (!payload) return
      flushLockRef.current = true
      closedRef.current = true
      if (editIdRef.current) {
        flushProductKeepalive(`/products/${editIdRef.current}`, 'PUT', {
          ...payload,
          // Keep existing status on edit; only force draft for brand-new products.
          status: payload.status || 'draft',
        })
      } else {
        flushProductKeepalive('/products', 'POST', { ...payload, status: 'draft' })
      }
    }

    window.addEventListener('pagehide', flushOnUnload)
    window.addEventListener('beforeunload', flushOnUnload)
    return () => {
      window.removeEventListener('pagehide', flushOnUnload)
      window.removeEventListener('beforeunload', flushOnUnload)
    }
  }, [])

  async function uploadFiles(files: FileList | File[], folder: 'products' | 'products/colors') {
    setUploading(true)
    setError('')
    try {
      const urls: string[] = []
      for (const file of Array.from(files)) {
        const result = await uploadImage(file, folder)
        urls.push(result.data.url)
      }
      return urls
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
      return []
    } finally {
      setUploading(false)
    }
  }

  async function handleProductImages(files?: FileList | File[] | null) {
    if (!files || (Array.isArray(files) ? files.length === 0 : files.length === 0)) return
    const urls = await uploadFiles(files, 'products')
    if (urls.length) setImages((prev) => [...prev, ...urls])
  }

  async function handleColorImages(index: number, files?: FileList | File[] | null) {
    if (!files || (Array.isArray(files) ? files.length === 0 : files.length === 0)) return
    const urls = await uploadFiles(files, 'products/colors')
    if (!urls.length) return
    setColors((prev) =>
      prev.map((color, i) => (i === index ? { ...color, images: [...color.images, ...urls] } : color)),
    )
  }

  function addTag(value: string) {
    const tag = value.trim().toLowerCase()
    if (!tag || tags.includes(tag)) return
    setTags((prev) => [...prev, tag])
    setTagInput('')
  }

  function removeTag(tag: string) {
    setTags((prev) => prev.filter((t) => t !== tag))
  }

  function collectImageUrls() {
    const urls = [...images]
    for (const color of colors) urls.push(...color.images)
    return urls
  }

  async function deleteCloudinaryUrls(urls: string[]) {
    await Promise.allSettled(urls.map((url) => deleteImage(url)))
  }

  function buildPayload(forceStatus?: 'active' | 'draft'): ProductInput {
    const nextStatus = forceStatus || status
    const cleanedColors = colors
      .map(
        (c): ColorVariant => ({
          name: c.name.trim(),
          hex: c.hex,
          price: c.price === '' ? null : Number(c.price),
          images: c.images,
        }),
      )
      .filter((c) => c.name && c.images.length > 0)

    return {
      name: name.trim() || (nextStatus === 'draft' ? 'Untitled draft' : name.trim()),
      description: description.trim(),
      price: price === '' ? 0 : Number(price),
      mrp: mrp === '' ? null : Number(mrp),
      stock: Number(stock || 0),
      status: nextStatus,
      images,
      category: categoryId || null,
      brand: brandId || null,
      tags,
      colors: cleanedColors,
      coupons: coupons
        .map(
          (c): ProductCoupon => ({
            id: c.id,
            code: c.code.trim().toUpperCase(),
            title: c.title.trim(),
            description: c.description.trim(),
            discountType: c.discountType,
            discountValue: Number(c.discountValue || 0),
            visibility: c.visibility,
            minOrderAmount: Number(c.minOrderAmount || 0),
            maxDiscount: c.maxDiscount === '' ? null : Number(c.maxDiscount),
            isActive: c.isActive,
          }),
        )
        .filter((c) => c.code),
    }
  }

  // Keep latest draft snapshot for tab-close keepalive saves.
  isDirtyRef.current = isDirty
  uploadingRef.current = uploading
  editIdRef.current = product?.id || null
  draftPayloadRef.current = buildPayload(isEdit ? status : 'draft')

  async function persist(
    forceStatus?: 'active' | 'draft',
    options?: { autoCloseDraft?: boolean },
  ) {
    if (flushLockRef.current && options?.autoCloseDraft) return
    setError('')
    const payload = buildPayload(forceStatus)
    const asDraft = payload.status === 'draft'

    if (!asDraft) {
      if (!payload.name.trim()) return setError('Product name is required')
      if (payload.price < 0 || price === '') return setError('Valid price is required')
      if (!payload.images.length) return setError('Add at least one product image')
      if (!payload.category) return setError('Select a category')
      for (const [index, color] of colors.entries()) {
        if (!color.name.trim()) return setError(`Color #${index + 1} needs a name`)
        if (!color.images.length) {
          return setError(`Color "${color.name || index + 1}" needs at least one image`)
        }
      }
      for (const [index, coupon] of coupons.entries()) {
        if (!coupon.code.trim()) return setError(`Coupon #${index + 1} needs a code`)
        const value = Number(coupon.discountValue)
        if (!Number.isFinite(value) || value < 0) {
          return setError(`Coupon "${coupon.code || index + 1}" needs a valid discount`)
        }
        if (coupon.discountType === 'percent' && value > 100) {
          return setError(`Coupon "${coupon.code}" percent cannot exceed 100`)
        }
      }
    }

    flushLockRef.current = true
    setSaving(true)
    try {
      const saved =
        isEdit && product ? await onUpdate(product.id, payload) : await onCreate(payload)
      closedRef.current = true
      onSaved(saved)
      if (options?.autoCloseDraft) {
        showToast(
          saved.name && saved.name !== 'Untitled draft'
            ? `Draft saved: ${saved.name}`
            : 'Product saved as draft',
          'success',
          pendingDraftToastRef.current ? { id: pendingDraftToastRef.current } : undefined,
        )
        pendingDraftToastRef.current = null
      } else if (forceStatus === 'active' && product?.status === 'draft') {
        showToast('Product published')
      }
      onClose()
    } catch (err) {
      flushLockRef.current = false
      setError(err instanceof Error ? err.message : 'Could not save product')
      if (options?.autoCloseDraft) {
        showToast(
          err instanceof Error ? err.message : 'Could not auto-save draft',
          'error',
          pendingDraftToastRef.current ? { id: pendingDraftToastRef.current } : undefined,
        )
        pendingDraftToastRef.current = null
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    await persist()
  }

  async function handleDiscard() {
    setDiscarding(true)
    setError('')
    try {
      if (!isEdit) {
        await deleteCloudinaryUrls(collectImageUrls())
      } else if (product) {
        const original = new Set([
          ...(product.images || []),
          ...(product.colors || []).flatMap((c) => c.images),
        ])
        const added = collectImageUrls().filter((url) => !original.has(url))
        if (added.length) await deleteCloudinaryUrls(added)
      }
      setClosePrompt(false)
      closedRef.current = true
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not discard changes')
    } finally {
      setDiscarding(false)
    }
  }

  async function handleSaveAsDraft() {
    setClosePrompt(false)
    await persist('draft')
  }

  return (
    <>
      <div className="modal-overlay">
        <div className="modal-card modal-card-lg modal-card-fixed" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3>{isEdit ? 'Edit Product' : 'Add New Product'}</h3>
            <button type="button" className="icon-btn" onClick={requestClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>

          <form className="modal-form-layout" onSubmit={handleSubmit}>
            <div className="modal-scroll">
              <div className="field">
                <span>Product images</span>
                <SortableImageGrid
                  urls={images}
                  onChange={setImages}
                  uploading={uploading}
                  uploadLabel="Add images"
                  onFiles={handleProductImages}
                />
              </div>

              <label className="field">
                <span>Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Product name" />
              </label>

              <RichTextEditor
                label="Description"
                value={description}
                onChange={setDescription}
                placeholder="Product description"
              />

              <div className="form-grid-3">
                <label className="field">
                  <span>Price (₹)</span>
                  <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
                </label>
                <label className="field">
                  <span>MRP (optional)</span>
                  <input type="number" min="0" step="0.01" value={mrp} onChange={(e) => setMrp(e.target.value)} />
                </label>
                <label className="field">
                  <span>Stock</span>
                  <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} />
                </label>
              </div>

              <label className="field">
                <span>Status</span>
                <AdminSelect
                  aria-label="Status"
                  value={status}
                  onChange={(next) => setStatus(next as 'active' | 'draft')}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'draft', label: 'Draft' },
                  ]}
                />
              </label>

              <div className="form-grid-2">
                <div className="field">
                  <span>Category</span>
                  <div className="select-with-action">
                    <AdminSelect
                      aria-label="Category"
                      value={categoryId}
                      onChange={setCategoryId}
                      placeholder="Select category"
                      options={[
                        { value: '', label: 'Select category' },
                        ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
                      ]}
                    />
                    <button type="button" className="btn btn-ghost" hidden={!can('products.categories')} onClick={() => setEntityModal('category')}>
                      <Plus size={16} /> Add
                    </button>
                  </div>
                </div>

                <div className="field">
                  <span>Brand</span>
                  <div className="select-with-action">
                    <AdminSelect
                      aria-label="Brand"
                      value={brandId}
                      onChange={setBrandId}
                      placeholder="No brand"
                      options={[
                        { value: '', label: 'No brand' },
                        ...brands.map((brand) => ({ value: brand.id, label: brand.name })),
                      ]}
                    />
                    <button type="button" className="btn btn-ghost" hidden={!can('products.brands')} onClick={() => setEntityModal('brand')}>
                      <Plus size={16} /> Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="field">
                <span>Tags</span>
                <div className="tags-box">
                  {tags.map((tag) => (
                    <span className="tag-chip" key={tag}>
                      {tag}
                      <button type="button" onClick={() => removeTag(tag)}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addTag(tagInput)
                      }
                    }}
                    placeholder="Type tag and press Enter"
                  />
                </div>
                {filteredTagSuggestions.length > 0 ? (
                  <div className="tag-suggestions">
                    {filteredTagSuggestions.map((tag) => (
                      <button key={tag} type="button" onClick={() => addTag(tag)}>
                        {tag}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="field">
                <div className="section-row">
                  <span>Colors (optional)</span>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setColors((prev) => [...prev, emptyColor()])}
                  >
                    <Plus size={16} /> Add color
                  </button>
                </div>

                {colors.length === 0 ? (
                  <p className="muted-note">No colors. Customers will see the default product images and price.</p>
                ) : (
                  <div className="color-list">
                    {colors.map((color, index) => (
                      <div className="color-card" key={index}>
                        <div className="color-card-top">
                          <label className="field">
                            <span>Color name</span>
                            <input
                              value={color.name}
                              onChange={(e) =>
                                setColors((prev) =>
                                  prev.map((item, i) => (i === index ? { ...item, name: e.target.value } : item)),
                                )
                              }
                              placeholder="e.g. Midnight Blue"
                            />
                          </label>
                          <label className="field field-narrow">
                            <span>Hex</span>
                            <input
                              type="color"
                              value={color.hex || '#000000'}
                              onChange={(e) =>
                                setColors((prev) =>
                                  prev.map((item, i) => (i === index ? { ...item, hex: e.target.value } : item)),
                                )
                              }
                            />
                          </label>
                          <label className="field">
                            <span>Price override (optional)</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={color.price}
                              onChange={(e) =>
                                setColors((prev) =>
                                  prev.map((item, i) => (i === index ? { ...item, price: e.target.value } : item)),
                                )
                              }
                              placeholder="Uses base price if empty"
                            />
                          </label>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => setColors((prev) => prev.filter((_, i) => i !== index))}
                            aria-label="Remove color"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <SortableImageGrid
                          urls={color.images}
                          onChange={(next) =>
                            setColors((prev) =>
                              prev.map((item, i) => (i === index ? { ...item, images: next } : item)),
                            )
                          }
                          uploading={uploading}
                          uploadLabel="Color images"
                          onFiles={(files) => handleColorImages(index, files)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="field">
                <div className="section-row">
                  <span className="coupon-section-title">
                    <TicketPercent size={16} /> Coupons (optional)
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setCouponEditor({ index: null })}
                  >
                    <Plus size={16} /> Add coupon
                  </button>
                </div>
                <p className="muted-note" style={{ marginTop: 0 }}>
                  Unhidden coupons show in the app. Hidden coupons work only when the customer enters the code.
                </p>

                {coupons.length === 0 ? (
                  <p className="muted-note">No coupons for this product yet.</p>
                ) : (
                  <div className="coupon-list">
                    {coupons.map((coupon, index) => (
                      <div className="coupon-card coupon-card-compact" key={coupon.id || index}>
                        <div className="coupon-compact-main">
                          <strong>{coupon.code || 'Untitled'}</strong>
                          <span>{coupon.title || 'No title'}</span>
                          <div className="coupon-badge-row" style={{ marginTop: 8 }}>
                            <span className={`coupon-pill ${coupon.visibility}`}>
                              {coupon.visibility === 'hidden' ? 'Hidden' : 'Unhidden'}
                            </span>
                            <span className="coupon-pill muted">
                              {coupon.discountType === 'percent'
                                ? `${coupon.discountValue || 0}% OFF`
                                : `₹${coupon.discountValue || 0} OFF`}
                            </span>
                            {!coupon.isActive ? (
                              <span className="coupon-pill danger">Disabled</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="coupon-compact-actions">
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => setCouponEditor({ index })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => setCoupons((prev) => prev.filter((_, i) => i !== index))}
                            aria-label="Remove coupon"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {error ? <p className="form-error">{error}</p> : null}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={requestClose} disabled={saving || discarding}>
                Cancel
              </button>
              <div className="modal-footer-actions">
                {isEdit && (product?.status === 'draft' || status === 'draft') ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={saving || uploading || discarding}
                      onClick={() => void persist('draft')}
                    >
                      {saving ? 'Saving…' : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={saving || uploading || discarding}
                      onClick={() => void persist('active')}
                    >
                      {saving ? 'Publishing…' : 'Publish'}
                    </button>
                  </>
                ) : (
                  <button type="submit" className="btn btn-primary" disabled={saving || uploading || discarding}>
                    {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add product'}
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      {closePrompt ? (
        <div className="modal-overlay modal-overlay-nested">
          <div className="modal-card modal-card-sm discard-prompt" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{isEdit ? 'Unsaved changes' : 'Leave without saving?'}</h3>
              <button type="button" className="icon-btn" onClick={() => setClosePrompt(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p className="discard-prompt-text">
                {isEdit
                  ? 'You have unsaved edits. Discard them, or save this product as a draft to finish later.'
                  : 'You have entered product details. Discard everything (including uploaded images), or save as a draft to edit later.'}
              </p>
              <div className="modal-actions discard-prompt-actions">
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  onClick={handleDiscard}
                  disabled={discarding || saving}
                >
                  {discarding ? 'Discarding…' : 'Discard'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveAsDraft}
                  disabled={discarding || saving || uploading}
                >
                  {saving ? 'Saving…' : 'Save as draft'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {entityModal ? (
        <EntityMiniModal
          kind={entityModal}
          onClose={() => setEntityModal(null)}
          onCreated={(entity) => {
            if (entityModal === 'category') {
              onCategoriesChange([...categories, entity as Category])
              setCategoryId(entity.id)
            } else {
              onBrandsChange([...brands, entity as Brand])
              setBrandId(entity.id)
            }
          }}
        />
      ) : null}

      {couponEditor ? (
        <ProductCouponEditorModal
          initial={couponEditor.index == null ? null : coupons[couponEditor.index]}
          onClose={() => setCouponEditor(null)}
          onSave={(draft) => {
            setCoupons((prev) => {
              if (couponEditor.index == null) return [...prev, draft]
              return prev.map((item, i) => (i === couponEditor.index ? draft : item))
            })
          }}
        />
      ) : null}
    </>
  )
}
