import { useCallback, useEffect, useState } from 'react'
import { fetchPartnerPaymentHistory, type PartnerAccountRequest } from '../../api/requests'
import { showToast } from '../Toast'
import { Drawer } from '../ui/Drawer'
import { AdminSelect } from '../ui/AdminSelect'
import { EmptyState, LoadingSkeleton, StatusBadge } from '../ui/FormComponents'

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
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(n) || 0)
}

function statusVariant(status: string): 'warning' | 'success' | 'neutral' {
  if (status === 'pending' || status === 'verification_pending') return 'warning'
  if (status === 'completed') return 'success'
  return 'neutral'
}

type Props = {
  open: boolean
  technicianId: string
  onClose: () => void
}

export function PaymentHistoryDrawer({ open, technicianId, onClose }: Props) {
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [range, setRange] = useState<'all' | 'month' | 'custom'>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [summary, setSummary] = useState<{
    totalNetEarnings: number
    totalPaid: number
    unpaidBalance: number
    pendingPayout: number
  } | null>(null)
  const [providerName, setProviderName] = useState('')
  const [providerCode, setProviderCode] = useState('')
  const [items, setItems] = useState<PartnerAccountRequest[]>([])

  const load = useCallback(async () => {
    if (!technicianId) return
    setLoading(true)
    try {
      const query: Record<string, string> = {}
      if (status) query.status = status
      if (range === 'month') {
        const now = new Date()
        const y = now.getFullYear()
        const m = String(now.getMonth() + 1).padStart(2, '0')
        query.from = `${y}-${m}-01`
        query.to = now.toISOString().slice(0, 10)
      } else if (range === 'custom') {
        if (from) query.from = from
        if (to) query.to = to
      }
      const res = await fetchPartnerPaymentHistory(technicianId, query)
      setSummary(res.data.summary)
      setItems(res.data.items)
      setProviderName(res.data.provider.name)
      setProviderCode(res.data.provider.technicianId)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load payment history', 'error')
    } finally {
      setLoading(false)
    }
  }, [technicianId, status, range, from, to])

  useEffect(() => {
    if (open) void load()
  }, [open, load])

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Payment History"
      subtitle={providerName ? `${providerName} · ${providerCode || '—'}` : undefined}
      width={560}
      loading={loading && !summary}
    >
      <div className="tech-toolbar" style={{ marginBottom: 16 }}>
        <AdminSelect
          aria-label="Date range"
          value={range}
          onChange={(next) => setRange(next as 'all' | 'month' | 'custom')}
          options={[
            { value: 'all', label: 'All Time' },
            { value: 'month', label: 'This Month' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        <AdminSelect
          aria-label="Status filter"
          value={status}
          onChange={setStatus}
          options={[
            { value: '', label: 'All statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'verification_pending', label: 'Verification pending' },
            { value: 'completed', label: 'Completed' },
            { value: 'dismissed', label: 'Dismissed' },
          ]}
        />
        <button type="button" className="btn btn-ghost" onClick={() => void load()}>
          Apply
        </button>
      </div>

      {range === 'custom' ? (
        <div className="tech-toolbar" style={{ marginBottom: 16 }}>
          <label className="field">
            <span>From</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="field">
            <span>To</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
      ) : null}

      {summary ? (
        <div className="audit-detail" style={{ marginBottom: 20 }}>
          <div className="audit-detail-field">
            <span className="audit-detail-label">Total Net Earnings</span>
            <span>{formatInr(summary.totalNetEarnings)}</span>
          </div>
          <div className="audit-detail-field">
            <span className="audit-detail-label">Total Paid</span>
            <span>{formatInr(summary.totalPaid)}</span>
          </div>
          <div className="audit-detail-field">
            <span className="audit-detail-label">Current Unpaid Balance</span>
            <span>{formatInr(summary.unpaidBalance)}</span>
          </div>
          <div className="audit-detail-field">
            <span className="audit-detail-label">Pending Payout</span>
            <span>{formatInr(summary.pendingPayout)}</span>
          </div>
        </div>
      ) : loading ? (
        <LoadingSkeleton lines={3} />
      ) : null}

      <h4>Payout requests</h4>
      {items.length === 0 && !loading ? (
        <EmptyState title="No payout history" description="Payout requests for this partner will appear here." />
      ) : (
        <div className="requests-list">
          {items.map((row) => (
            <article key={row.id} className="request-card">
              <div className="request-card-title-row">
                <h3>{formatInr(row.payload?.amount)}</h3>
                <StatusBadge status={row.status} variant={statusVariant(row.status)} />
              </div>
              <p className="request-meta">Requested: {formatWhen(row.createdAt)}</p>
              {row.resolvedAt ? (
                <p className="request-meta">Resolved: {formatWhen(row.resolvedAt)}</p>
              ) : null}
              {row.payload?.payoutAccount?.maskedNumber ? (
                <p className="request-meta">
                  Bank: {row.payload.payoutAccount.bankLabel || 'Account'}{' '}
                  {row.payload.payoutAccount.maskedNumber}
                </p>
              ) : null}
              <p className="request-meta">Request #{row.id.slice(-8)}</p>
            </article>
          ))}
        </div>
      )}
    </Drawer>
  )
}
