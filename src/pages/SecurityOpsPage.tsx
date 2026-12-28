import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Shield, Activity, Clock } from 'lucide-react'
import {
  fetchAbuseSignals,
  fetchAuditLogs,
  fetchSecurityOverview,
  reviewAbuseSignal,
  type AbuseSignalRow,
  type AdminAuditRow,
} from '../api/security'
import { showToast } from '../components/Toast'
import { Drawer } from '../components/ui/Drawer'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { StatusBadge, LoadingSkeleton, EmptyState, ErrorState } from '../components/ui/FormComponents'
import {
  DISPATCH_EVENT_LABELS,
  LIFECYCLE_EVENT_LABELS,
  BOOKING_STATUS_LABELS,
  OUTBOX_STATUS_LABELS,
  ABUSE_TYPE_LABELS,
  AUDIT_ACTION_LABELS,
  getLabel,
} from '../utils/displayAdapters'

type TabId = 'overview' | 'audit' | 'abuse'

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'overview', label: 'Analytics' },
  { id: 'audit', label: 'Audit logs' },
  { id: 'abuse', label: 'Abuse signals' },
]

const DATE_RANGES = [
  { value: 1, label: 'Today' },
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
]

function severityVariant(severity: string): 'danger' | 'warning' | 'info' | 'neutral' {
  if (severity === 'critical') return 'danger'
  if (severity === 'high') return 'danger'
  if (severity === 'medium') return 'warning'
  return 'info'
}

function CountTable({
  title,
  rows,
  labelMap,
}: {
  title: string
  rows: Array<{ key: string; count: number }>
  labelMap?: Record<string, string>
}) {
  return (
    <div className="analytics-card">
      <h3 className="analytics-card-title">{title}</h3>
      {rows.length === 0 ? (
        <p className="muted-note">No data in selected period</p>
      ) : (
        <div className="analytics-list">
          {rows.map((row) => (
            <div className="analytics-list-row" key={row.key}>
              <span className="analytics-list-label">
                {labelMap ? getLabel(labelMap, row.key) : row.key}
              </span>
              <span className="analytics-list-count">{row.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function SecurityOpsPage() {
  const { can } = useAdmin()
  const [tab, setTab] = useState<TabId>('overview')
  const [days, setDays] = useState(7)
  const [customDays, setCustomDays] = useState('7')
  function applyDays(value: number) {
    const count = Math.min(90, Math.max(1, Math.floor(value || days)))
    setDays(count)
    setCustomDays(String(count))
  }
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof fetchSecurityOverview>>['data'] | null>(null)
  const [audits, setAudits] = useState<AdminAuditRow[]>([])
  const [abuse, setAbuse] = useState<AbuseSignalRow[]>([])
  const [selectedAudit, setSelectedAudit] = useState<AdminAuditRow | null>(null)
  const [selectedAbuse, setSelectedAbuse] = useState<AbuseSignalRow | null>(null)
  const [dismissConfirm, setDismissConfirm] = useState<AbuseSignalRow | null>(null)
  const [actionBusy, setActionBusy] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (tab === 'overview') {
        const res = await fetchSecurityOverview(days)
        setOverview(res.data)
      } else if (tab === 'audit') {
        const res = await fetchAuditLogs(80)
        setAudits(res.data.items)
      } else {
        const res = await fetchAbuseSignals('open', 80)
        setAbuse(res.data.items)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load'
      setError(message)
      showToast(message, 'error')
    } finally {
      setLoading(false)
    }
  }, [tab, days])

  useEffect(() => { void load() }, [load])

  async function handleReview(id: string, status: string) {
    setActionBusy(id)
    try {
      await reviewAbuseSignal(id, status)
      showToast('Signal updated')
      setAbuse((prev) => prev.filter((s) => s.id !== id))
      setSelectedAbuse(null)
      setDismissConfirm(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error')
    } finally {
      setActionBusy('')
    }
  }

  return (
    <>
      <section className="page-content security-page">
        <div className="page-content-topbar">
          <div className="filter-chip-grid">
            {TABS.filter(item => item.id === 'overview' || can('security.' + item.id)).map((item) => (
              <button key={item.id} type="button" className={`filter-chip ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-ghost" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
          </button>
        </div>

        {/* Date range for overview */}
        {tab === 'overview' && (
          <div className="date-range-bar">
            {DATE_RANGES.map((r) => (
              <button key={r.value} type="button" className={`date-range-btn ${days === r.value ? 'active' : ''}`} aria-pressed={days === r.value} onClick={() => applyDays(r.value)}>
                {r.label}
              </button>
            ))}
            <label className="date-range-custom">
              Custom
              <input type="number" min={1} max={90} aria-label="Custom days" value={customDays}
                onChange={e => setCustomDays(e.target.value)}
                onBlur={() => applyDays(Number(customDays))}
                onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
              <span>days</span>
            </label>
          </div>
        )}

        {error && <ErrorState message={error} onRetry={load} />}
        {loading && <LoadingSkeleton lines={5} />}

        {/* ─── Analytics Overview ─── */}
        {!loading && tab === 'overview' && overview && (
          <div className="security-overview">
            <div className="kpi-cards">
              <div className="kpi-card">
                <Activity size={20} />
                <div className="kpi-card-data">
                  <span className="kpi-value">{overview.summary.bookingsInWindow}</span>
                  <span className="kpi-label">Bookings</span>
                </div>
              </div>
              <div className="kpi-card kpi-card--warning">
                <Shield size={20} />
                <div className="kpi-card-data">
                  <span className="kpi-value">{overview.summary.openAbuseSignals}</span>
                  <span className="kpi-label">Open abuse signals</span>
                </div>
              </div>
              <div className={`kpi-card ${overview.summary.outboxBacklog > 50 ? 'kpi-card--warning' : ''}`}>
                <Clock size={20} />
                <div className="kpi-card-data">
                  <span className="kpi-value">{overview.summary.outboxBacklog}</span>
                  <span className="kpi-label">Notification backlog</span>
                </div>
              </div>
              <div className="kpi-card">
                <Activity size={20} />
                <div className="kpi-card-data">
                  <span className="kpi-value">{overview.summary.xpAwarded.toLocaleString()}</span>
                  <span className="kpi-label">XP awarded</span>
                </div>
              </div>
            </div>

            <div className="analytics-grid">
              <CountTable title="Bookings by status" rows={overview.bookingsByStatus} labelMap={BOOKING_STATUS_LABELS} />
              <CountTable title="Dispatch events" rows={overview.dispatchByEventType} labelMap={DISPATCH_EVENT_LABELS} />
              <CountTable title="Lifecycle events" rows={overview.lifecycleByEventType} labelMap={LIFECYCLE_EVENT_LABELS} />
              <CountTable title="Notification delivery" rows={overview.outboxByStatus} labelMap={OUTBOX_STATUS_LABELS} />
              <CountTable title="Open abuse by severity" rows={overview.openAbuseBySeverity} />
              <CountTable title="Top admin actions" rows={overview.topAdminActions} labelMap={AUDIT_ACTION_LABELS} />
            </div>
          </div>
        )}

        {/* ─── Audit Logs ─── */}
        {!loading && tab === 'audit' && (
          <>
            {audits.length === 0 ? (
              <EmptyState title="No audit logs yet" description="Actions will appear here as admins make changes." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Action</th>
                      <th>Actor</th>
                      <th>Resource</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audits.map((row) => (
                      <tr key={row.id} className="clickable-row" onClick={() => setSelectedAudit(row)}>
                        <td>{row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}</td>
                        <td>{getLabel(AUDIT_ACTION_LABELS, row.action)}</td>
                        <td>{row.actorLabel || '—'}</td>
                        <td>{row.resourceType} {row.resourceId ? `#${row.resourceId.slice(-6)}` : ''}</td>
                        <td><StatusBadge status={row.success ? 'Success' : 'Failed'} variant={row.success ? 'success' : 'danger'} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* ─── Abuse Signals ─── */}
        {!loading && tab === 'abuse' && (
          <>
            {abuse.length === 0 ? (
              <EmptyState icon={<Shield size={32} />} title="No open abuse signals" description="All signals have been reviewed. The system is clean." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Type</th>
                      <th>Severity</th>
                      <th>Reason</th>
                      <th>Source IP</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {abuse.map((row) => (
                      <tr key={row.id}>
                        <td>{row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}</td>
                        <td>{getLabel(ABUSE_TYPE_LABELS, row.signalType)}</td>
                        <td><StatusBadge status={row.severity} variant={severityVariant(row.severity)} /></td>
                        <td>{row.reason || '—'}</td>
                        <td><code>{row.ip || '—'}</code></td>
                        <td className="action-cell">
                          <button type="button" className="btn btn-ghost btn-sm" disabled={actionBusy === row.id} onClick={() => setSelectedAbuse(row)}>Review</button>
                          <button type="button" className="btn btn-ghost btn-sm" disabled={actionBusy === row.id} hidden={!can('security.review')} onClick={() => setDismissConfirm(row)}>Dismiss</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* Audit detail drawer */}
      <Drawer open={!!selectedAudit} onClose={() => setSelectedAudit(null)} title="Audit Event Details" width={520}>
        {selectedAudit && (
          <div className="audit-detail">
            <div className="audit-detail-field">
              <span className="audit-detail-label">Action</span>
              <span>{getLabel(AUDIT_ACTION_LABELS, selectedAudit.action)}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Raw action code</span>
              <code>{selectedAudit.action}</code>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Actor</span>
              <span>{selectedAudit.actorLabel || '—'}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Resource</span>
              <span>{selectedAudit.resourceType} #{selectedAudit.resourceId}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Time</span>
              <span>{selectedAudit.createdAt ? new Date(selectedAudit.createdAt).toLocaleString() : '—'}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Result</span>
              <StatusBadge status={selectedAudit.success ? 'Success' : 'Failed'} variant={selectedAudit.success ? 'success' : 'danger'} />
            </div>
          </div>
        )}
      </Drawer>

      {/* Abuse review drawer */}
      <Drawer open={!!selectedAbuse} onClose={() => setSelectedAbuse(null)} title="Review Abuse Signal" width={520}>
        {selectedAbuse && (
          <div className="audit-detail">
            <div className="audit-detail-field">
              <span className="audit-detail-label">Type</span>
              <span>{getLabel(ABUSE_TYPE_LABELS, selectedAbuse.signalType)}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Severity</span>
              <StatusBadge status={selectedAbuse.severity} variant={severityVariant(selectedAbuse.severity)} />
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Reason</span>
              <span>{selectedAbuse.reason || '—'}</span>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Source IP</span>
              <code>{selectedAbuse.ip || '—'}</code>
            </div>
            <div className="audit-detail-field">
              <span className="audit-detail-label">Time</span>
              <span>{selectedAbuse.createdAt ? new Date(selectedAbuse.createdAt).toLocaleString() : '—'}</span>
            </div>
            <div className="drawer-form-footer">
              <button className="btn btn-ghost" onClick={() => setSelectedAbuse(null)}>Close</button>
              <button className="btn btn-primary" disabled={actionBusy === selectedAbuse.id} hidden={!can('security.review')} onClick={() => void handleReview(selectedAbuse.id, 'reviewed')}>
                {actionBusy === selectedAbuse.id ? 'Processing…' : 'Mark as Reviewed'}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      {/* Dismiss confirmation */}
      <ConfirmDialog
        open={!!dismissConfirm}
        onCancel={() => setDismissConfirm(null)}
        onConfirm={async () => { if (dismissConfirm) await handleReview(dismissConfirm.id, 'dismissed') }}
        title="Dismiss abuse signal?"
        message="This will mark the signal as dismissed. Make sure you have reviewed it and determined it is not a real threat."
        confirmLabel="Dismiss signal"
        destructive
      />
    </>
  )
}
