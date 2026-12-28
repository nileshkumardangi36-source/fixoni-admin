import { useState } from 'react'
import { X } from 'lucide-react'
import { uploadImage } from '../../api/uploads'
import type { GlobalCoupon, GlobalCouponInput } from '../../api/coupons'
import { AdminSelect } from '../ui/AdminSelect'
import { RichTextEditor } from '../ui/RichTextEditor'
import { ImageUploadZone } from './ImageUploadZone'
import { ImageThumb } from './ImageThumb'

type Props = {
  coupon?: GlobalCoupon | null
  onClose: () => void
  onSave: (payload: GlobalCouponInput) => Promise<void>
}

export function GlobalCouponFormModal({ coupon, onClose, onSave }: Props) {
  const isEdit = Boolean(coupon)
  const [code, setCode] = useState(coupon?.code || '')
  const [title, setTitle] = useState(coupon?.title || '')
  const [description, setDescription] = useState(coupon?.description || '')
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>(
    coupon?.discountType === 'flat' ? 'flat' : 'percent',
  )
  const [discountValue, setDiscountValue] = useState(
    coupon?.discountValue != null ? String(coupon.discountValue) : '',
  )
  const [visibility, setVisibility] = useState<'hidden' | 'unhidden'>(
    coupon?.visibility === 'hidden' ? 'hidden' : 'unhidden',
  )
  const [minOrderAmount, setMinOrderAmount] = useState(String(coupon?.minOrderAmount ?? 0))
  const [maxDiscount, setMaxDiscount] = useState(
    coupon?.maxDiscount != null ? String(coupon.maxDiscount) : '',
  )
  const [isActive, setIsActive] = useState(coupon?.isActive !== false)
  const [bannerImageUrl, setBannerImageUrl] = useState(coupon?.bannerImageUrl || '')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleBanner(files: FileList | File[]) {
    const file = Array.from(files)[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const result = await uploadImage(file, 'coupons/banners')
      setBannerImageUrl(result.data.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Banner upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!code.trim()) return setError('Coupon code is required')
    const value = Number(discountValue)
    if (!Number.isFinite(value) || value < 0) return setError('Valid discount value is required')
    if (discountType === 'percent' && value > 100) return setError('Percent cannot exceed 100')

    setSaving(true)
    try {
      await onSave({
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        discountType,
        discountValue: value,
        visibility,
        minOrderAmount: Number(minOrderAmount || 0),
        maxDiscount: maxDiscount === '' ? null : Number(maxDiscount),
        isActive,
        bannerImageUrl: bannerImageUrl.trim(),
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save coupon')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isEdit ? 'Edit store coupon' : 'Create coupon'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'grid', gap: 12 }}>
            <p className="muted-note" style={{ margin: 0 }}>
              Store-wide coupon — applies on any product when the customer enters this code.
              Optional banner (440×98) shows on the home screen below the main banner.
            </p>

            <div className="form-grid-2">
              <label className="field">
                <span>Coupon code</span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="SAVE50"
                  style={{ textTransform: 'uppercase' }}
                  required
                />
              </label>
              <label className="field">
                <span>Title</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Flat 50% off storewide"
                />
              </label>
            </div>

            <RichTextEditor
              label="Description"
              value={description}
              onChange={setDescription}
              placeholder="Shown in coupon lists"
            />

            <div className="form-grid-2">
              <label className="field">
                <span>Discount type</span>
                <AdminSelect
                  aria-label="Discount type"
                  value={discountType}
                  onChange={(next) => setDiscountType(next as 'percent' | 'flat')}
                  options={[
                    { value: 'percent', label: 'Percent (%)' },
                    { value: 'flat', label: 'Flat (₹)' },
                  ]}
                />
              </label>
              <label className="field">
                <span>Discount value</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Visibility</span>
                <AdminSelect
                  aria-label="Visibility"
                  value={visibility}
                  onChange={(next) => setVisibility(next as 'hidden' | 'unhidden')}
                  options={[
                    { value: 'unhidden', label: 'Unhidden (show in app)' },
                    { value: 'hidden', label: 'Hidden (code only)' },
                  ]}
                />
              </label>
              <label className="field">
                <span>Min. order (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Max discount cap (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  placeholder="Optional"
                  disabled={discountType === 'flat'}
                />
              </label>
              <label className="field">
                <span>Status</span>
                <AdminSelect
                  aria-label="Status"
                  value={isActive ? 'active' : 'inactive'}
                  onChange={(next) => setIsActive(next === 'active')}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Disabled' },
                  ]}
                />
              </label>
            </div>

            <div className="field">
              <span>Home banner (440 × 98 px)</span>
              <div className="coupon-banner-upload">
                {bannerImageUrl ? (
                  <ImageThumb url={bannerImageUrl} onDeleted={() => setBannerImageUrl('')} />
                ) : null}
                <ImageUploadZone
                  uploading={uploading}
                  label="Upload banner"
                  hint="Recommended 440×98"
                  onFiles={handleBanner}
                  onExisting={(assets) => setBannerImageUrl(assets[0]?.url || bannerImageUrl)}
                />
              </div>
            </div>

            {error ? <p className="form-error">{error}</p> : null}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
              {saving ? 'Saving…' : isEdit ? 'Save coupon' : 'Create coupon'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
