import { useAdmin } from '../../adminContext'
import { useEffect, useState } from 'react'
import { Trash2, Banknote } from 'lucide-react'
import {
  approveAdminTechnician,
  blockAdminTechnician,
  deleteAdminTechnician,
  rejectAdminTechnician,
  reviewTechnicianCapability,
  unblockAdminTechnician,
} from '../../api/technicians'
import { Modal } from '../ui/Modal'
import { PartnerAvatar } from './PartnerAvatar'
import { showToast } from '../Toast'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import type { TechnicianPartner } from '../../types'
import { TechnicianDecisionModal, statusBadgeClass } from './TechnicianDecisionModal'
import { PaymentHistoryDrawer } from './PaymentHistoryDrawer'

type Props = {
  technicianId: string
  initial?: TechnicianPartner | null
  loadDetail: (id: string) => Promise<TechnicianPartner>
  onClose: () => void
  onChanged: (tech: TechnicianPartner) => void
  onDeleted?: (id: string) => void
}

type Decision = 'approve' | 'reject' | 'block' | 'unblock'

function serviceLabel(services: TechnicianPartner['services']) {
  return services
    .map((s) => (typeof s === 'string' ? '' : s.name))
    .filter(Boolean)
    .join(', ')
}

function categoryLabel(categories: TechnicianPartner['serviceCategories']) {
  if (!categories?.length) return ''
  return categories
    .map((s) => (typeof s === 'string' ? '' : s.name))
    .filter(Boolean)
    .join(', ')
}

export function TechnicianDetailModal({
  technicianId,
  loadDetail,
  onClose,
  onChanged,
  onDeleted,
}: Props) {
  const { can } = useAdmin()
  const [tech, setTech] = useState<TechnicianPartner | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState<Decision | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [rejectSkill, setRejectSkill] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setTech(null)
    setError('')
    loadDetail(technicianId)
      .then((data) => {
        if (!cancelled) setTech(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load service partner')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [technicianId, loadDetail, retry])

  async function runDecision(message: string) {
    if (!tech || !decision) return
    setBusy(true)
    try {
      if (decision === 'approve') await approveAdminTechnician(tech.id, message)
      else if (decision === 'reject') await rejectAdminTechnician(tech.id, message)
      else if (decision === 'block') await blockAdminTechnician(tech.id, message)
      else await unblockAdminTechnician(tech.id)

      const refreshed = await loadDetail(tech.id)
      setTech(refreshed)
      onChanged(refreshed)
      const toast =
        decision === 'approve'
          ? 'Service Partner approved'
          : decision === 'reject'
            ? 'Service Partner rejected'
            : decision === 'block'
              ? 'Service Partner blocked'
              : 'Service Partner unblocked'
      showToast(toast)
      setDecision(null)
    } finally {
      setBusy(false)
    }
  }

  async function reviewCapability(capabilityId: string, status: 'approved' | 'rejected') {
    if (!tech || busy) return
    setBusy(true)
    try {
      await reviewTechnicianCapability(tech.id, capabilityId, status)
      const refreshed = await loadDetail(tech.id)
      setTech(refreshed)
      onChanged(refreshed)
      showToast(status === 'approved' ? 'Capability approved' : 'Capability rejected')
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : 'Capability review failed', 'error')
    } finally { setBusy(false) }
  }

  const nested = Boolean(decision || confirmDelete || paymentOpen || rejectSkill)
  return (
    <>
      <Modal open onClose={onClose} suspended={nested} loading={busy} size="lg" className="partner-detail-dialog"
        title={tech?.name || 'Service Partner details'} subtitle={tech ? `Service Partner · ${tech.technicianId}` : 'Loading partner information'}
        headerLeading={tech ? <PartnerAvatar name={tech.name} url={tech.profileImageUrl} size={52} /> : undefined}
        footer={<div className="partner-footer-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            hidden={!can('technicians.payments')} onClick={() => setPaymentOpen(true)}
            disabled={!tech}
          >
            <Banknote size={15} /> Payment History
          </button>
          {can('technicians.approve') && tech && tech.status === 'pending' ? (
            <>
              <button type="button" className="btn btn-danger" onClick={() => setDecision('reject')}>
                Reject
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setDecision('approve')}>
                Approve
              </button>
            </>
          ) : null}
          {can('technicians.block') && tech && tech.status === 'approved' && !tech.isBlocked ? (
            <button type="button" className="btn btn-danger" onClick={() => setDecision('block')}>
              Block
            </button>
          ) : null}
          {can('technicians.block') && tech && tech.status === 'approved' && tech.isBlocked ? (
            <button type="button" className="btn btn-primary" onClick={() => setDecision('unblock')}>
              Unblock
            </button>
          ) : null}
          {tech ? (
            <button
              type="button"
              className="btn btn-danger"
              hidden={!can('technicians.delete')} onClick={() => setConfirmDelete(true)}
              disabled={busy}
            >
              <Trash2 size={15} />
              Delete account
            </button>
          ) : null}
        </div>}>
        <div>
            {loading ? <p className="muted-note">Loading details…</p> : null}
            {error ? <div className="form-error" role="alert">{error}<button className="btn btn-ghost" onClick={() => setRetry((value) => value + 1)}>Retry</button></div> : null}
            {tech && !loading ? (
              <div className="tech-detail-grid">
                <div className="tech-detail-profile">
                  <div>
                    <strong>{tech.name}</strong>
                    <div className="tech-detail-badges">
                      <span className={`badge ${statusBadgeClass(tech.status)}`}>{tech.status}</span>
                      {tech.isBlocked ? <span className="badge danger">blocked</span> : null}
                      {tech.deletionRequest?.status === 'pending' ? (
                        <span className="badge warning">delete requested</span>
                      ) : null}
                      <span className="badge accent">{tech.source}</span>
                    </div>
                    {tech.adminMessage ? (
                      <p className="muted-note">Admin message: {tech.adminMessage}</p>
                    ) : null}
                    {tech.isBlocked && tech.blockMessage ? (
                      <p className="muted-note">Block message: {tech.blockMessage}</p>
                    ) : null}
                  </div>
                </div>

                <section className="tech-detail-section">
                  <h4>Overview</h4>
                  <dl className="tech-dl">
                    <div><dt>Phone</dt><dd>{tech.phone}</dd></div>
                    <div><dt>Email</dt><dd>{tech.email}{tech.emailVerified ? ' ✓' : ''}</dd></div>
                    <div><dt>Age</dt><dd>{tech.age || '—'}</dd></div>
                    <div><dt>Joined</dt><dd>{tech.createdAt ? new Date(tech.createdAt).toLocaleDateString('en-IN') : '—'}</dd></div>
                  </dl>
                </section>

                <section className="tech-detail-section partner-skills-section">
                  <h4>Services &amp; Skills</h4>
                  <p className="muted-note">Capability approval is separate from account approval. Pending skills are not eligible for dispatch.</p>
                  {tech.capabilityGroups?.length ? tech.capabilityGroups.map((group) => <div className="partner-skill-group" key={group.serviceId}>
                    <div className="partner-skill-heading"><strong>{group.name}</strong>{group.coverageMode === 'LOCATION_FREE' && <span className="badge accent">Remote</span>}</div>
                    {group.capabilities.length ? group.capabilities.map((capability) => <div className="partner-skill-row" key={capability.capabilityId}>
                      <span><strong>{capability.label}</strong><small>{capability.kind === 'MAIN_SERVICE' ? 'Main capability' : 'Specialized skill'}{capability.legacy ? ' · Legacy expertise compatibility' : ''}</small></span>
                      <span className={`badge ${statusBadgeClass(capability.status)}`}>{capability.status === 'pending' ? 'Pending approval' : capability.status === 'approved' ? 'Approved' : 'Rejected'}</span>
                      {can('technicians.capabilities') && capability.status === 'pending' && <span className="tech-capability-actions"><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setRejectSkill(capability.capabilityId)}>Reject</button><button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void reviewCapability(capability.capabilityId, 'approved')}>Approve</button></span>}
                    </div>) : <p className="muted-note">No current capability records. Existing service expertise is retained.</p>}
                  </div>) : <p className="muted-note">No services or skills selected.</p>}
                </section>
                <section className="tech-detail-section">
                  <h4>Coverage &amp; availability</h4>
                  <dl className="tech-dl">
                    <div><dt>Address</dt><dd>{[tech.addressLine1, tech.addressLine2].filter(Boolean).join(', ')}</dd></div>
                    <div><dt>City / District</dt><dd>{tech.city}, {tech.district}</dd></div>
                    <div><dt>State / PIN</dt><dd>{tech.state} · {tech.pincode}</dd></div>
                    <div><dt>Service radius</dt><dd>{tech.serviceRadiusKm != null ? `${tech.serviceRadiusKm} km` : 'Not configured'}<small className="muted-note">Radius applies to location-based services only.</small></dd></div>
                    <div><dt>Availability</dt><dd>{tech.isOnline ? 'Online' : 'Offline'}</dd></div>
                    <div><dt>Landmark</dt><dd>{tech.landmark || '—'}</dd></div>
                    <div>
                      <dt>Geo</dt>
                      <dd>
                        {tech.geo
                          ? `${tech.geo.lat.toFixed(5)}, ${tech.geo.lng.toFixed(5)}`
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="tech-detail-section">
                  <h4>Documents</h4>
                  <div className="tech-doc-grid">
                    {[
                      ['Aadhar front', tech.aadharFrontUrl],
                      ['Aadhar back', tech.aadharBackUrl],
                      ['PAN', tech.panUrl],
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
                  <h4>Education & categories</h4>
                  <dl className="tech-dl">
                    <div>
                      <dt>Education</dt>
                      <dd>
                        {tech.educationLevel}
                        {tech.educationLevel === 'other' && tech.otherQualification
                          ? ` — ${tech.otherQualification}`
                          : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>Categories</dt>
                      <dd>{categoryLabel(tech.serviceCategories) || '—'}</dd>
                    </div>
                    <div>
                      <dt>Services</dt>
                      <dd>{serviceLabel(tech.services) || '—'}</dd>
                    </div>
                    <div>
                      <dt>Acceptance window</dt>
                      <dd>
                        {tech.acceptanceWindowStart && tech.acceptanceWindowEnd
                          ? `${tech.acceptanceWindowStart} – ${tech.acceptanceWindowEnd}`
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </section>


                <section className="tech-detail-section">
                  <h4>Bank</h4>
                  <dl className="tech-dl">
                    <div><dt>Account</dt><dd>{tech.accountNumber || '—'}</dd></div>
                    <div><dt>IFSC</dt><dd>{tech.ifsc || '—'}</dd></div>
                    <div><dt>UPI</dt><dd>{tech.upiId || '—'}</dd></div>
                  </dl>
                </section>
              </div>
            ) : null}
        </div>
      </Modal>

      {decision && tech ? (
        <TechnicianDecisionModal
          action={decision}
          technicianName={tech.name}
          technicianIdLabel={tech.technicianId}
          busy={busy}
          onClose={() => setDecision(null)}
          onConfirm={runDecision}
        />
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        destructive
        title="Delete this partner account?"
        message={`${tech?.name || 'This partner'} will be removed permanently. Profile photo and KYC documents will be deleted from Cloudinary. This cannot be undone.`}
        confirmLabel="Delete permanently"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          if (!tech) return
          setBusy(true)
          try {
            await deleteAdminTechnician(tech.id)
            showToast('Service Partner account deleted')
            setConfirmDelete(false)
            onDeleted?.(tech.id)
            onClose()
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Could not delete account', 'error')
          } finally {
            setBusy(false)
          }
        }}
      />
      <ConfirmDialog open={Boolean(rejectSkill)} destructive title="Reject this skill?" message="This capability will not qualify the partner for jobs requiring it. Other capability approvals remain unchanged." confirmLabel="Reject skill" onCancel={() => setRejectSkill(null)} onConfirm={async () => { if (rejectSkill) await reviewCapability(rejectSkill, 'rejected'); setRejectSkill(null) }} />
      <PaymentHistoryDrawer
        open={paymentOpen}
        technicianId={technicianId}
        onClose={() => setPaymentOpen(false)}
      />
    </>
  )
}
