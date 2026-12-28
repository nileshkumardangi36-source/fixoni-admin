import { useEffect, useState } from 'react'
import { Pencil, Trash2, X } from 'lucide-react'
import {
  deleteGlobalCoupon,
  fetchGlobalCoupons,
  type GlobalCoupon,
} from '../../api/coupons'

type Props = {
  onClose: () => void
  onEdit: (coupon: GlobalCoupon) => void
  onChanged?: () => void
}

export function GlobalCouponListModal({ onClose, onEdit, onChanged }: Props) {
  const [items, setItems] = useState<GlobalCoupon[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await fetchGlobalCoupons()
      setItems(result.data.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load coupons')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function handleDelete(coupon: GlobalCoupon) {
    if (!coupon.id) return
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return
    setDeletingId(coupon.id)
    setError('')
    try {
      await deleteGlobalCoupon(coupon.id)
      setItems((prev) => prev.filter((item) => item.id !== coupon.id))
      onChanged?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete coupon')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-card-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Store coupons</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 12 }}>
          <p className="muted-note" style={{ margin: 0 }}>
            Coupons created from the Create Coupon button. Edit or delete them here.
          </p>
          {error ? <div className="form-error">{error}</div> : null}
          {loading ? (
            <p className="muted-note">Loading coupons…</p>
          ) : items.length === 0 ? (
            <p className="muted-note">No store coupons yet. Use Create Coupon to add one.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {items.map((coupon) => (
                <div
                  key={coupon.id || coupon.code}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    border: '1px solid var(--border, #e5e7eb)',
                    borderRadius: 10,
                    background: '#fff',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontFamily: 'ui-monospace, monospace' }}>{coupon.code}</strong>
                      <span
                        className="badge"
                        style={{
                          fontSize: 11,
                          opacity: coupon.isActive === false ? 0.7 : 1,
                        }}
                      >
                        {coupon.isActive === false ? 'Inactive' : 'Active'}
                      </span>
                      <span className="badge" style={{ fontSize: 11 }}>
                        {coupon.visibility === 'hidden' ? 'Hidden' : 'Visible'}
                      </span>
                    </div>
                    <div className="muted-note" style={{ marginTop: 4 }}>
                      {coupon.title || 'Untitled'} ·{' '}
                      {coupon.discountType === 'flat'
                        ? `₹${coupon.discountValue} off`
                        : `${coupon.discountValue}% off`}
                      {coupon.minOrderAmount ? ` · Min ₹${coupon.minOrderAmount}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onEdit(coupon)}
                      title="Edit"
                    >
                      <Pencil size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      disabled={deletingId === coupon.id}
                      onClick={() => void handleDelete(coupon)}
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
