import { useState } from 'react'
import { X } from 'lucide-react'
import { AdminSelect } from '../ui/AdminSelect'
import { RichTextEditor } from '../ui/RichTextEditor'

export type CouponDraft = {
  id?: string
  code: string
  title: string
  description: string
  discountType: 'percent' | 'flat'
  discountValue: string
  visibility: 'hidden' | 'unhidden'
  minOrderAmount: string
  maxDiscount: string
  isActive: boolean
}

type Props = {
  initial?: CouponDraft | null
  onClose: () => void
  onSave: (coupon: CouponDraft) => void
}

const emptyDraft = (): CouponDraft => ({
  code: '',
  title: '',
  description: '',
  discountType: 'percent',
  discountValue: '',
  visibility: 'unhidden',
  minOrderAmount: '0',
  maxDiscount: '',
  isActive: true,
})

export function ProductCouponEditorModal({ initial, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<CouponDraft>(initial || emptyDraft())
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.code.trim()) return setError('Coupon code is required')
    const value = Number(draft.discountValue)
    if (!Number.isFinite(value) || value < 0) return setError('Valid discount value is required')
    if (draft.discountType === 'percent' && value > 100) return setError('Percent cannot exceed 100')
    onSave({
      ...draft,
      code: draft.code.trim().toUpperCase(),
      title: draft.title.trim(),
      description: draft.description.trim(),
    })
    onClose()
  }

  return (
    <div className="modal-overlay modal-overlay-nested">
      <div className="modal-card modal-card-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{initial ? 'Edit product coupon' : 'Add product coupon'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'grid', gap: 12 }}>
            <div className="form-grid-2">
              <label className="field">
                <span>Coupon code</span>
                <input
                  value={draft.code}
                  onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value.toUpperCase() }))}
                  placeholder="SAVE20"
                  style={{ textTransform: 'uppercase' }}
                  required
                />
              </label>
              <label className="field">
                <span>Title</span>
                <input
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  placeholder="Flat 20% off"
                />
              </label>
            </div>
            <RichTextEditor
              label="Description"
              value={draft.description}
              onChange={(next) => setDraft((d) => ({ ...d, description: next }))}
              placeholder="Shown under the coupon in the app"
            />
            <div className="form-grid-2">
              <label className="field">
                <span>Discount type</span>
                <AdminSelect
                  aria-label="Discount type"
                  value={draft.discountType}
                  onChange={(next) =>
                    setDraft((d) => ({
                      ...d,
                      discountType: next as 'percent' | 'flat',
                    }))
                  }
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
                  value={draft.discountValue}
                  onChange={(e) => setDraft((d) => ({ ...d, discountValue: e.target.value }))}
                  required
                />
              </label>
              <label className="field">
                <span>Visibility</span>
                <AdminSelect
                  aria-label="Visibility"
                  value={draft.visibility}
                  onChange={(next) =>
                    setDraft((d) => ({
                      ...d,
                      visibility: next as 'hidden' | 'unhidden',
                    }))
                  }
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
                  value={draft.minOrderAmount}
                  onChange={(e) => setDraft((d) => ({ ...d, minOrderAmount: e.target.value }))}
                />
              </label>
              <label className="field">
                <span>Max discount cap (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={draft.maxDiscount}
                  onChange={(e) => setDraft((d) => ({ ...d, maxDiscount: e.target.value }))}
                  placeholder="Optional"
                  disabled={draft.discountType === 'flat'}
                />
              </label>
              <label className="field">
                <span>Status</span>
                <AdminSelect
                  aria-label="Status"
                  value={draft.isActive ? 'active' : 'inactive'}
                  onChange={(next) => setDraft((d) => ({ ...d, isActive: next === 'active' }))}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Disabled' },
                  ]}
                />
              </label>
            </div>
            {error ? <p className="form-error">{error}</p> : null}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {initial ? 'Save coupon' : 'Add coupon'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
