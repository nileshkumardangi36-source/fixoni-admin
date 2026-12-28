import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Banknote, Inbox, MapPin, Trash2 } from 'lucide-react'
import {
  approveAdminRequest,
  dismissAdminRequest,
  fetchAdminRequests,
  fetchPayoutWalletContext,
  verifyAdminPayoutTransfer,
  type AccountRequestKind,
  type AccountRequestStatus,
  type LocationPayload,
  type PartnerAccountRequest,
} from '../api/requests'
import { showToast } from '../components/Toast'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Drawer } from '../components/ui/Drawer'
import { AdminSelect } from '../components/ui/AdminSelect'
import { EmptyState, ErrorState, LoadingSkeleton, StatusBadge } from '../components/ui/FormComponents'

function formatWhen(value?: string | null) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatInr(n?: number | null) {
  const v = Number(n) || 0
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(v)
}

function statusVariant(status: string): 'warning' | 'success' | 'neutral' {
  if (status === 'pending' || status === 'verification_pending') return 'warning'
  if (status === 'completed') return 'success'
  return 'neutral'
}

function kindLabel(kind: string) {
  if (kind === 'location_change') return 'Location change'
  if (kind === 'payout_request') return 'Payout request'
  if (kind === 'account_deletion') return 'Account deletion'
  return kind || 'Request'
}

function formatAddress(loc?: LocationPayload | null) {
  if (!loc) return '—'
  return [
    loc.addressLine1,
    loc.addressLine2,
    loc.landmark,
    loc.city,
    loc.district,
    loc.state,
    loc.pincode,
  ]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(', ')
}

function osmEmbedUrl(lat?: number, lng?: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return ''
  const d = 0.012
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lng! - d}%2C${lat! - d}%2C${lng! + d}%2C${lat! + d}&layer=mapnik&marker=${lat}%2C${lng}`
}

type PayoutContext = Awaited<ReturnType<typeof fetchPayoutWalletContext>>['data']

export function RequestsPage() {
  const { can } = useAdmin()
  const [items, setItems] = useState<PartnerAccountRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<AccountRequestStatus>('open')
  const [kindFilter, setKindFilter] = useState<AccountRequestKind>('')
  const [selected, setSelected] = useState<PartnerAccountRequest | null>(null)
  const [payoutCtx, setPayoutCtx] = useState<PayoutContext | null>(null)
  const [ctxLoading, setCtxLoading] = useState(false)
  const [pendingAction, setPendingAction] = useState<{
    type: 'approve' | 'dismiss' | 'verify'
    row: PartnerAccountRequest
  } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchAdminRequests(statusFilter, kindFilter)
      setItems(result.data.items)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load requests'
      setError(message)
      showToast(message, 'error')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, kindFilter])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!selected || selected.kind !== 'payout_request') {
      setPayoutCtx(null)
      return
    }
    let cancelled = false
    setCtxLoading(true)
    fetchPayoutWalletContext(selected.id)
      .then((res) => {
        if (!cancelled) setPayoutCtx(res.data)
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : 'Failed to load payout details', 'error')
        }
      })
      .finally(() => {
        if (!cancelled) setCtxLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selected])

  const openCount = useMemo(
    () => items.filter((row) => row.status === 'pending' || row.status === 'verification_pending').length,
    [items],
  )

  const isLocation = selected?.kind === 'location_change'
  const isPayout = selected?.kind === 'payout_request'
  const isDeletion = selected?.kind === 'account_deletion'
  const proposed = selected?.payload

  async function runAction() {
    if (!pendingAction) return
    const { type, row } = pendingAction
    try {
      if (type === 'dismiss') {
        await dismissAdminRequest(row.id)
        showToast('Request dismissed', 'success')
      } else if (type === 'verify') {
        await verifyAdminPayoutTransfer(row.id)
        showToast('Verification sent to provider', 'success')
      } else if (row.kind === 'location_change') {
        await approveAdminRequest(row.id)
        showToast('Location updated', 'success')
      } else if (row.kind === 'account_deletion') {
        await approveAdminRequest(row.id)
        showToast('Account deleted', 'success')
      }
      setPendingAction(null)
      setSelected(null)
      await load()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Action failed'
      if (message.toLowerCase().includes('not confirmed')) {
        showToast('Provider has not confirmed receipt of this payment.', 'warning')
      } else {
        showToast(message, 'error')
      }
    }
  }

  function cardActions(row: PartnerAccountRequest) {
    if (row.kind === 'payout_request') {
      if (row.status === 'pending' || row.status === 'verification_pending') {
        return (
          <div className="request-card-actions" onClick={(e) => e.stopPropagation()}>
            {row.status === 'pending' ? (
              <button
                type="button"
                className="btn btn-ghost"
                hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'dismiss', row })}
              >
                Dismiss
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-primary"
              hidden={!can('requests.verify')} onClick={() => setPendingAction({ type: 'verify', row })}
            >
              <Banknote size={15} />
              {row.status === 'verification_pending' ? 'Verify Again' : 'Verify Transfer'}
            </button>
          </div>
        )
      }
      return null
    }

    if (row.status !== 'pending') {
      return row.resolvedNote ? <p className="request-resolved">{row.resolvedNote}</p> : null
    }

    if (row.kind === 'location_change') {
      return (
        <div className="request-card-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="btn btn-ghost"
            hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'dismiss', row })}
          >
            Dismiss
          </button>
          <button
            type="button"
            className="btn btn-primary"
            hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'approve', row })}
          >
            <MapPin size={15} />
            Approve location
          </button>
        </div>
      )
    }

    if (row.kind === 'account_deletion') {
      return (
        <div className="request-card-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="btn btn-ghost"
            hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'dismiss', row })}
          >
            Dismiss
          </button>
          <button
            type="button"
            className="btn btn-danger"
            hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'approve', row })}
          >
            <Trash2 size={15} />
            Delete account
          </button>
        </div>
      )
    }

    return null
  }

  return (
    <section className="panel requests-page">
      <div className="panel-header">
        <div>
          <h2>Partner requests</h2>
          <p className="muted-note">
            Location changes, payout requests, and account deletions from the Service Partner app.
          </p>
        </div>
      </div>

      <div className="tech-toolbar">
        <label className="field tech-filter-field">
          <span>Status</span>
          <AdminSelect
            aria-label="Request status filter"
            value={statusFilter}
            onChange={(next) => setStatusFilter(next as AccountRequestStatus)}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'pending', label: 'Pending' },
              { value: 'verification_pending', label: 'Verification pending' },
              { value: 'completed', label: 'Completed' },
              { value: 'dismissed', label: 'Dismissed' },
            ]}
          />
        </label>
        <label className="field tech-filter-field">
          <span>Type</span>
          <AdminSelect
            aria-label="Request type filter"
            value={kindFilter}
            onChange={(next) => setKindFilter(next as AccountRequestKind)}
            options={[
              { value: '', label: 'All types' },
              { value: 'payout_request', label: 'Payout request' },
              { value: 'location_change', label: 'Location change' },
              { value: 'account_deletion', label: 'Account deletion' },
            ]}
          />
        </label>
        <button type="button" className="btn btn-ghost" onClick={() => void load()} disabled={loading}>
          Refresh
        </button>
        {!loading ? <span className="requests-count">{openCount} open</span> : null}
      </div>

      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingSkeleton lines={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Inbox size={28} />}
          title="No requests"
          description="Matching partner requests will appear here."
        />
      ) : (
        <div className="requests-list">
          {items.map((row) => {
            const initial = (row.snapshot.name || row.snapshot.technicianId || '?')
              .trim()
              .slice(0, 1)
              .toUpperCase()
            const clickable = true
            const amount = Number(row.payload?.amount) || 0
            return (
              <article
                key={row.id}
                className="request-card request-card--clickable"
                onClick={() => setSelected(row)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelected(row)
                  }
                }}
                role={clickable ? 'button' : undefined}
                tabIndex={0}
              >
                <div className="request-card-main">
                  {row.snapshot.profileImageUrl ? (
                    <img className="request-avatar" src={row.snapshot.profileImageUrl} alt="" />
                  ) : (
                    <div className="request-avatar request-avatar-fallback">{initial}</div>
                  )}
                  <div className="request-card-copy">
                    <div className="request-card-title-row">
                      <h3>{kindLabel(row.kind).toUpperCase()}</h3>
                      <StatusBadge status={row.status} variant={statusVariant(row.status)} />
                    </div>
                    <p className="request-meta">
                      <span>{row.snapshot.name || 'Service partner'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{row.snapshot.technicianId || '—'}</span>
                    </p>
                    {row.kind === 'payout_request' ? (
                      <div className="request-reason">
                        <span>Requested amount</span>
                        <p>{formatInr(amount)}</p>
                      </div>
                    ) : row.kind === 'location_change' ? (
                      <div className="request-reason">
                        <span>Proposed location</span>
                        <p>{formatAddress(row.payload)}</p>
                      </div>
                    ) : (
                      <div className="request-reason">
                        <span>Reason</span>
                        <p>{row.reason.trim() || 'No reason provided.'}</p>
                      </div>
                    )}
                    <p className="request-time">Requested {formatWhen(row.createdAt)}</p>
                    <p className="muted-note" style={{ marginTop: 6 }}>
                      View details →
                    </p>
                  </div>
                </div>
                {cardActions(row)}
              </article>
            )
          })}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={
          isPayout
            ? 'Payout request'
            : isLocation
              ? 'Location change details'
              : 'Account deletion'
        }
        subtitle={selected ? kindLabel(selected.kind) : undefined}
        width={560}
        loading={isPayout && ctxLoading}
        footer={
          selected ? (
            <div className="drawer-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)}>
                Close
              </button>
              {isPayout &&
              (selected.status === 'pending' || selected.status === 'verification_pending') ? (
                <>
                  {selected.status === 'pending' ? (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'dismiss', row: selected })}
                    >
                      Dismiss
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-primary"
                    hidden={!can('requests.verify')} onClick={() => setPendingAction({ type: 'verify', row: selected })}
                  >
                    {selected.status === 'verification_pending' ? 'Verify Again' : 'Verify Transfer'}
                  </button>
                </>
              ) : null}
              {isLocation && selected.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'dismiss', row: selected })}
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'approve', row: selected })}
                  >
                    Approve Location
                  </button>
                </>
              ) : null}
              {isDeletion && selected.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'dismiss', row: selected })}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    hidden={!can('requests.decide')} onClick={() => setPendingAction({ type: 'approve', row: selected })}
                  >
                    Delete account
                  </button>
                </>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {selected ? (
          <div className="audit-detail">
            <div className="audit-detail-field">
              <span className="audit-detail-label">Provider</span>
              <span>{selected.snapshot.name || '—'}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Provider ID</span>
              <span>{selected.snapshot.technicianId || '—'}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Phone</span>
              <span>{selected.snapshot.phone || '—'}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Status</span>
              <StatusBadge status={selected.status} variant={statusVariant(selected.status)} />
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Requested</span>
              <span>{formatWhen(selected.createdAt)}</span>
            </div>

            {isPayout ? (
              <>
                <h4 style={{ marginTop: 20 }}>Wallet Summary</h4>
                <div className="audit-detail-field">
                  <span className="audit-detail-label">Unpaid Balance</span>
                  <span>{formatInr(payoutCtx?.balances.unpaidBalance)}</span>
                </div>
                <div className="audit-detail-field">
                  <span className="audit-detail-label">Available Balance</span>
                  <span>{formatInr(payoutCtx?.balances.availableForPayout)}</span>
                </div>
                <div className="audit-detail-field">
                  <span className="audit-detail-label">Pending Payout</span>
                  <span>{formatInr(payoutCtx?.balances.pendingPayout)}</span>
                </div>
                <h4 style={{ marginTop: 20 }}>Requested Payout</h4>
                <div className="audit-detail-field">
                  <span className="audit-detail-label">Amount</span>
                  <span>{formatInr(selected.payload?.amount)}</span>
                </div>
                {selected.payload?.providerResponse ? (
                  <div className="audit-detail-field">
                    <span className="audit-detail-label">Provider response</span>
                    <span>{selected.payload.providerResponse}</span>
                  </div>
                ) : null}
                <h4 style={{ marginTop: 20 }}>Payment Details</h4>
                {payoutCtx && <div className="audit-detail-field">
                  <span className="audit-detail-label">Bank details</span>
                  <span>{payoutCtx.payoutAccount?.detailsValid ? 'On file · bank verification unavailable' : 'Missing or invalid · review required'}</span>
                </div>}
                <div className="audit-detail-field">
                  <span className="audit-detail-label">Account</span>
                  <span>
                    {(payoutCtx?.payoutAccount || selected.payload?.payoutAccount)?.label || '—'}
                  </span>
                </div>
                <div className="audit-detail-field">
                  <span className="audit-detail-label">Masked number</span>
                  <span>
                    {(payoutCtx?.payoutAccount || selected.payload?.payoutAccount)?.maskedNumber ||
                      '—'}
                  </span>
                </div>
                <div className="audit-detail-field">
                  <span className="audit-detail-label">IFSC</span>
                  <span>
                    {(payoutCtx?.payoutAccount || selected.payload?.payoutAccount)?.ifsc || '—'}
                  </span>
                </div>
              </>
            ) : null}

            {isLocation ? (
              <>
                <h4 style={{ marginTop: 20 }}>Current Location</h4>
                <p>{formatAddress(selected.snapshot.currentAddress)}</p>
                <h4 style={{ marginTop: 20 }}>Requested New Location</h4>
                <p>{formatAddress(proposed)}</p>
                {proposed?.lat != null && proposed?.lng != null ? (
                  <iframe
                    title="Proposed location map"
                    className="request-map"
                    src={osmEmbedUrl(proposed.lat, proposed.lng)}
                  />
                ) : null}
              </>
            ) : null}

            {isDeletion ? (
              <>
                <h4 style={{ marginTop: 20 }}>Deletion reason</h4>
                <p>{selected.reason.trim() || 'No reason provided.'}</p>
              </>
            ) : null}
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === 'verify'
            ? 'Verify bank transfer?'
            : pendingAction?.type === 'dismiss'
              ? 'Dismiss this request?'
              : pendingAction?.row.kind === 'account_deletion'
                ? 'Delete this partner account?'
                : 'Approve location change?'
        }
        message={
          pendingAction?.type === 'verify'
            ? 'Confirm only after you have manually transferred the amount. The provider will be asked to confirm receipt.'
            : pendingAction?.type === 'dismiss' && pendingAction.row.kind === 'payout_request'
              ? 'Reserved payout amount will return to the provider’s available balance.'
              : pendingAction?.row.kind === 'location_change' && pendingAction.type === 'dismiss'
                ? 'Their current location stays active.'
                : pendingAction?.row.kind === 'account_deletion'
                  ? 'This permanently deletes the partner account and KYC images.'
                  : 'This will apply the requested change.'
        }
        confirmLabel={
          pendingAction?.type === 'verify'
            ? 'Verify Transfer'
            : pendingAction?.type === 'dismiss'
              ? 'Dismiss'
              : pendingAction?.row.kind === 'account_deletion'
                ? 'Delete account'
                : 'Approve'
        }
        destructive={
          pendingAction?.type === 'approve' && pendingAction.row.kind === 'account_deletion'
        }
        onCancel={() => setPendingAction(null)}
        onConfirm={() => void runAction()}
      />
    </section>
  )
}
