import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, X } from 'lucide-react'
import { approveReview, fetchReviews, rejectReview, type AdminReview } from '../api/reviews'
import { fetchSettings, updateSettings } from '../api/settings'
import { AdminSelect } from '../components/ui/AdminSelect'

const ISSUE_LABELS: Record<string, string> = {
  quality: 'Product Quality Issues',
  missing: 'Wrong / Missing Product',
  damaged: 'Defective / Damaged Product',
  other: 'Other Reasons',
}

export function ReviewsPage() {
  const { can } = useAdmin()
  const navigate = useNavigate()
  const [reviews, setReviews] = useState<AdminReview[]>([])
  const [status, setStatus] = useState('')
  const [autoApprove, setAutoApprove] = useState(false)
  const [loading, setLoading] = useState(true)
  const [savingToggle, setSavingToggle] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<AdminReview | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [reviewsRes, settingsRes] = await Promise.all([
        fetchReviews(status || undefined),
        fetchSettings(),
      ])
      setReviews(reviewsRes.data.items)
      setAutoApprove(settingsRes.data.autoApproveReviews)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reviews')
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => {
    load()
  }, [load])

  async function toggleAutoApprove() {
    const next = !autoApprove
    setSavingToggle(true)
    setError('')
    try {
      const result = await updateSettings({ autoApproveReviews: next })
      setAutoApprove(result.data.autoApproveReviews)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update setting')
    } finally {
      setSavingToggle(false)
    }
  }

  async function handleApprove(id: string) {
    try {
      const result = await approveReview(id)
      setReviews((prev) => prev.map((item) => (item.id === id ? result.data : item)))
      setSelected((prev) => (prev?.id === id ? result.data : prev))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approve failed')
    }
  }

  async function handleReject(id: string) {
    const confirmed = window.confirm('Reject and permanently delete this review?')
    if (!confirmed) return
    try {
      await rejectReview(id)
      setReviews((prev) => prev.filter((item) => item.id !== id))
      setSelected((prev) => (prev?.id === id ? null : prev))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reject failed')
    }
  }

  function goToProduct(productId?: string) {
    if (!productId) return
    navigate(`/products?edit=${productId}`)
  }

  return (
    <>
      <section className="panel review-settings">
        <div className="review-settings-row">
          <div>
            <h2>Auto-approve reviews</h2>
            <p>
              When on, customer reviews go live immediately and the app shows all five rating bars
              (including Bad / Very Bad). When off, you must approve each review and the app shows
              only Very Good / Good / Ok-Ok bars.
            </p>
          </div>
          <button
            type="button"
            className={`toggle-switch ${autoApprove ? 'on' : ''}`}
            onClick={toggleAutoApprove}
            disabled={savingToggle || !can('reviews.settings')}
            aria-pressed={autoApprove}
          >
            <span className="toggle-knob" />
            <span className="toggle-label">{autoApprove ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </section>

      <div className="toolbar" style={{ maxWidth: 240 }}>
        <AdminSelect
          aria-label="Review status filter"
          value={status}
          onChange={setStatus}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'approved', label: 'Approved' },
          ]}
        />
      </div>

      {error ? <p className="form-error page-error">{error}</p> : null}

      <section className="panel">
        {loading ? (
          <div className="empty-state">
            <p>Loading reviews…</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="empty-state">
            <h3>No reviews yet</h3>
            <p>Customer reviews will appear here for approval.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Customer</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Private feedback</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((review) => (
                  <tr
                    key={review.id}
                    className="review-row-clickable"
                    onClick={() => setSelected(review)}
                  >
                    <td>
                      <div className="review-product-cell">
                        {review.product.images?.[0] ? (
                          <img src={review.product.images[0]} alt="" />
                        ) : null}
                        <span>{review.product.name || 'Product'}</span>
                      </div>
                    </td>
                    <td>{review.user.name}</td>
                    <td>
                      {review.rating} ★ · {review.label}
                    </td>
                    <td className="review-comment-cell">{review.comment || '—'}</td>
                    <td className="review-comment-cell">
                      {review.issueReason ? (
                        <div>
                          <strong>{ISSUE_LABELS[review.issueReason] || review.issueReason}</strong>
                          {review.issueComment ? (
                            <div style={{ marginTop: 4, color: '#555' }}>{review.issueComment}</div>
                          ) : null}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          review.status === 'approved' ? 'success' : 'warning'
                        }`}
                      >
                        {review.status}
                      </span>
                    </td>
                    <td>{review.createdAt ? new Date(review.createdAt).toLocaleString() : '—'}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="product-admin-card-actions" style={{ padding: 0 }}>
                        {review.status !== 'approved' ? (
                          <button type="button" className="btn btn-primary" hidden={!can('reviews.moderate')} onClick={() => handleApprove(review.id)}>
                            Approve
                          </button>
                        ) : null}
                        <button type="button" className="btn btn-danger-ghost" hidden={!can('reviews.moderate')} onClick={() => handleReject(review.id)}>
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected ? (
        <div className="modal-overlay">
          <div className="modal-card modal-card-lg review-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Review details</h3>
              <button type="button" className="icon-btn" onClick={() => setSelected(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body review-detail-body">
              <div className="review-detail-product">
                {selected.product.images?.[0] ? (
                  <img src={selected.product.images[0]} alt="" className="review-detail-product-img" />
                ) : (
                  <div className="review-detail-product-img placeholder">No image</div>
                )}
                <div className="review-detail-product-info">
                  <p className="review-detail-label">Product</p>
                  <h4>{selected.product.name || 'Product'}</h4>
                  <p className="review-detail-label" style={{ marginTop: 6, textTransform: 'none', letterSpacing: 0 }}>
                    ID: {selected.product.id}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost review-goto-product"
                  hidden={!can('products.edit')} onClick={() => goToProduct(selected.product.id)}
                >
                  <ExternalLink size={15} />
                  Go to Products
                </button>
              </div>

              <div className="review-detail-grid">
                <div className="review-detail-block">
                  <p className="review-detail-label">Customer</p>
                  <p className="review-detail-value">{selected.user.name}</p>
                </div>
                <div className="review-detail-block">
                  <p className="review-detail-label">Rating</p>
                  <p className="review-detail-value">
                    {selected.rating} ★ · {selected.label}
                  </p>
                </div>
                <div className="review-detail-block">
                  <p className="review-detail-label">Status</p>
                  <span
                    className={`badge ${
                      selected.status === 'approved' ? 'success' : 'warning'
                    }`}
                  >
                    {selected.status}
                  </span>
                </div>
                <div className="review-detail-block">
                  <p className="review-detail-label">Submitted</p>
                  <p className="review-detail-value">
                    {selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '—'}
                  </p>
                </div>
              </div>

              <div className="review-detail-block">
                <p className="review-detail-label">Public comment</p>
                <p className="review-detail-value">{selected.comment || '—'}</p>
              </div>

              <div className="review-detail-block private">
                <p className="review-detail-label">Private feedback (admin only)</p>
                {selected.issueReason ? (
                  <>
                    <p className="review-detail-value">
                      <strong>{ISSUE_LABELS[selected.issueReason] || selected.issueReason}</strong>
                    </p>
                    {selected.issueComment ? (
                      <p className="review-detail-value" style={{ marginTop: 6 }}>
                        {selected.issueComment}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="review-detail-value">—</p>
                )}
              </div>

              {selected.photos?.length ? (
                <div className="review-detail-block">
                  <p className="review-detail-label">Photos ({selected.photos.length})</p>
                  <div className="review-detail-photos">
                    {selected.photos.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        <img src={url} alt="" />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>
                  Close
                </button>
                {selected.status !== 'approved' ? (
                  <button type="button" className="btn btn-primary" hidden={!can('reviews.moderate')} onClick={() => handleApprove(selected.id)}>
                    Approve
                  </button>
                ) : null}
                <button type="button" className="btn btn-danger-ghost" hidden={!can('reviews.moderate')} onClick={() => handleReject(selected.id)}>
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
