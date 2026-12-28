import { useAdmin } from '../../adminContext'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import {
  approveAdminDeliveryPartner,
  blockAdminDeliveryPartner,
  rejectAdminDeliveryPartner,
  unblockAdminDeliveryPartner,
} from '../../api/deliveryPartners'
import { showToast } from '../Toast'
import type { DeliveryPartner } from '../../types'
import { DeliveryPartnerDecisionModal, statusBadgeClass } from './DeliveryPartnerDecisionModal'

type Props = {
  partnerId: string
  initial?: DeliveryPartner | null
  loadDetail: (id: string) => Promise<DeliveryPartner>
  onClose: () => void
  onChanged: (partner: DeliveryPartner) => void
}

type Decision = 'approve' | 'reject' | 'block' | 'unblock'

export function DeliveryPartnerDetailModal({
  partnerId,
  initial = null,
  loadDetail,
  onClose,
  onChanged,
}: Props) {
  const { can } = useAdmin()
  const [partner, setPartner] = useState<DeliveryPartner | null>(initial)
  const [loading, setLoading] = useState(!initial || !initial.aadharFrontUrl)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState<Decision | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    loadDetail(partnerId)
      .then((data) => {
        if (!cancelled) setPartner(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load partner')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [partnerId, loadDetail])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && !decision) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, decision, onClose])

  async function runDecision(message: string) {
    if (!partner || !decision) return
    setBusy(true)
    try {
      let result
      if (decision === 'approve') result = await approveAdminDeliveryPartner(partner.id, message)
      else if (decision === 'reject') result = await rejectAdminDeliveryPartner(partner.id, message)
      else if (decision === 'block') result = await blockAdminDeliveryPartner(partner.id, message)
      else result = await unblockAdminDeliveryPartner(partner.id)

      setPartner(result.data)
      onChanged(result.data)
      const toast =
        decision === 'approve'
          ? 'Delivery partner approved'
          : decision === 'reject'
            ? 'Delivery partner rejected'
            : decision === 'block'
              ? 'Delivery partner blocked'
              : 'Delivery partner unblocked'
      showToast(toast)
      setDecision(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card modal-card-lg tech-detail-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Delivery partner application</h3>
            <p className="muted-note">
              {partner ? `${partner.name} · ${partner.deliveryPartnerId}` : 'Loading…'}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-scroll">
          <div className="modal-body">
            {loading ? <p className="muted-note">Loading details…</p> : null}
            {error ? <div className="form-error">{error}</div> : null}
            {partner && !loading ? (
              <div className="tech-detail-grid">
                <div className="tech-detail-profile">
                  {partner.profileImageUrl ? (
                    <img src={partner.profileImageUrl} alt={partner.name} />
                  ) : (
                    <div className="tech-detail-avatar-fallback">{partner.name.slice(0, 1)}</div>
                  )}
                  <div>
                    <strong>{partner.name}</strong>
                    <div className="tech-detail-badges">
                      <span className={`badge ${statusBadgeClass(partner.status)}`}>{partner.status}</span>
                      {partner.isBlocked ? <span className="badge danger">blocked</span> : null}
                      <span className="badge accent">{partner.source}</span>
                    </div>
                    {partner.adminMessage ? (
                      <p className="muted-note">Admin message: {partner.adminMessage}</p>
                    ) : null}
                    {partner.isBlocked && partner.blockMessage ? (
                      <p className="muted-note">Block message: {partner.blockMessage}</p>
                    ) : null}
                  </div>
                </div>

                <section className="tech-detail-section">
                  <h4>Profile</h4>
                  <dl className="tech-dl">
                    <div><dt>Phone</dt><dd>{partner.phone}</dd></div>
                    <div><dt>Email</dt><dd>{partner.email}{partner.emailVerified ? ' ✓' : ''}</dd></div>
                    <div><dt>Age</dt><dd>{partner.age}</dd></div>
                  </dl>
                </section>

                <section className="tech-detail-section">
                  <h4>Location</h4>
                  <dl className="tech-dl">
                    <div><dt>Address</dt><dd>{[partner.addressLine1, partner.addressLine2].filter(Boolean).join(', ')}</dd></div>
                    <div><dt>City / District</dt><dd>{partner.city}, {partner.district}</dd></div>
                    <div><dt>State / PIN</dt><dd>{partner.state} · {partner.pincode}</dd></div>
                    <div><dt>Landmark</dt><dd>{partner.landmark || '—'}</dd></div>
                    <div>
                      <dt>Geo</dt>
                      <dd>
                        {partner.geo
                          ? `${partner.geo.lat.toFixed(5)}, ${partner.geo.lng.toFixed(5)}`
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="tech-detail-section">
                  <h4>Documents</h4>
                  <div className="tech-doc-grid">
                    {[
                      ['Aadhar front', partner.aadharFrontUrl],
                      ['Aadhar back', partner.aadharBackUrl],
                      ['PAN', partner.panUrl],
                      ['Driving license', partner.drivingLicenseUrl],
                    ].map(([label, url]) => (
                      <div key={label} className="tech-doc-card">
                        <span>{label}</span>
                        {url ? (
                          <a href={url} target="_blank" rel="noreferrer">
                            <img src={url} alt={label} />
                          </a>
                        ) : (
                          <div className="tech-doc-missing">No image</div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                <section className="tech-detail-section">
                  <h4>Education & vehicle</h4>
                  <dl className="tech-dl">
                    <div>
                      <dt>Education</dt>
                      <dd>
                        {partner.educationLevel}
                        {partner.educationLevel === 'other' && partner.otherQualification
                          ? ` — ${partner.otherQualification}`
                          : ''}
                      </dd>
                    </div>
                    <div><dt>Vehicle</dt><dd>{partner.vehicleType} · {partner.vehicleNumber}</dd></div>
                  </dl>
                </section>

                <section className="tech-detail-section">
                  <h4>Bank</h4>
                  <dl className="tech-dl">
                    <div><dt>Account</dt><dd>{partner.accountNumber || '—'}</dd></div>
                    <div><dt>IFSC</dt><dd>{partner.ifsc || '—'}</dd></div>
                    <div><dt>UPI</dt><dd>{partner.upiId || '—'}</dd></div>
                  </dl>
                </section>
              </div>
            ) : null}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          {can('delivery-partners.approve') && partner && partner.status === 'pending' ? (
            <>
              <button type="button" className="btn btn-danger" onClick={() => setDecision('reject')}>
                Reject
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setDecision('approve')}>
                Approve
              </button>
            </>
          ) : null}
          {can('delivery-partners.block') && partner && partner.status === 'approved' && !partner.isBlocked ? (
            <button type="button" className="btn btn-danger" onClick={() => setDecision('block')}>
              Block
            </button>
          ) : null}
          {can('delivery-partners.block') && partner && partner.status === 'approved' && partner.isBlocked ? (
            <button type="button" className="btn btn-primary" onClick={() => setDecision('unblock')}>
              Unblock
            </button>
          ) : null}
        </div>
      </div>

      {decision && partner ? (
        <DeliveryPartnerDecisionModal
          action={decision}
          partnerName={partner.name}
          partnerIdLabel={partner.deliveryPartnerId}
          busy={busy}
          onClose={() => setDecision(null)}
          onConfirm={runDecision}
        />
      ) : null}
    </div>
  )
}
