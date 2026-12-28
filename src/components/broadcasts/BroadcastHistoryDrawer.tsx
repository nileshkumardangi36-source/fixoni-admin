import { useEffect, useState } from 'react'
import { CalendarRange, History, Package, Search, Wrench } from 'lucide-react'
import { audienceLabels, fetchBroadcastHistory, fetchBroadcastHistoryTargets, type BroadcastRun } from '../../api/broadcasts'
import { AdminSelect } from '../ui/AdminSelect'
import { Drawer } from '../ui/Drawer'

type RangeKey = 'today' | '7d' | '30d' | 'custom'
type TargetType = 'all' | 'product' | 'service'

function dateBounds(range: RangeKey, customFrom: string, customTo: string) {
  const now = new Date()
  if (range === 'custom') {
    return {
      from: customFrom ? new Date(`${customFrom}T00:00:00`).toISOString() : undefined,
      to: customTo ? new Date(`${customTo}T23:59:59.999`).toISOString() : undefined,
    }
  }
  const from = new Date(now)
  if (range === 'today') from.setHours(0, 0, 0, 0)
  else from.setDate(from.getDate() - (range === '7d' ? 7 : 30))
  return { from: from.toISOString(), to: now.toISOString() }
}

function statusLabel(status: BroadcastRun['status']) {
  if (status === 'sent') return 'Sent'
  if (status === 'partial') return 'Partial'
  if (status === 'failed') return 'Failed'
  if (status === 'sending') return 'Sending'
  if (status === 'queued') return 'Scheduled'
  return 'Cancelled'
}

function statusClass(status: BroadcastRun['status']) {
  if (status === 'sent') return 'badge--success'
  if (status === 'partial' || status === 'queued' || status === 'sending') return 'badge--warning'
  if (status === 'failed') return 'badge--danger'
  return 'badge--neutral'
}

function formatDate(value: string, timezone: string) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timezone,
  }).format(new Date(value))
}

export function BroadcastHistoryDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [range, setRange] = useState<RangeKey>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [items, setItems] = useState<BroadcastRun[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [targetType, setTargetType] = useState<TargetType>('all')
  const [targetId, setTargetId] = useState('')
  const [targetOptions, setTargetOptions] = useState<Array<{ value: string; label: string }>>([])
  const [targetsLoading, setTargetsLoading] = useState(false)

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 300)
    return () => window.clearTimeout(id)
  }, [query])

  useEffect(() => {
    if (!open || targetType === 'all') {
      setTargetOptions([])
      return
    }
    let cancelled = false
    setTargetsLoading(true)
    fetchBroadcastHistoryTargets(targetType)
      .then((result) => result.data.items.map((item) => ({ value: item.id, label: item.label })))
      .then((options) => { if (!cancelled) setTargetOptions(options) })
      .catch(() => { if (!cancelled) setTargetOptions([]) })
      .finally(() => { if (!cancelled) setTargetsLoading(false) })
    return () => { cancelled = true }
  }, [open, targetType])

  useEffect(() => {
    if (!open) return
    setPage(1)
    const bounds = dateBounds(range, customFrom, customTo)
    setLoading(true)
    setError('')
    fetchBroadcastHistory({
      page: 1,
      search: debounced,
      ...bounds,
      targetType: targetType === 'all' ? undefined : targetType,
      targetId: targetId || undefined,
    })
      .then((result) => {
        setItems(result.data.items)
        setTotal(result.data.total)
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Could not load history'))
      .finally(() => setLoading(false))
  }, [open, debounced, range, customFrom, customTo, reloadKey, targetId, targetType])

  async function loadMore() {
    const nextPage = page + 1
    setLoading(true)
    try {
      const result = await fetchBroadcastHistory({
        page: nextPage,
        search: debounced,
        ...dateBounds(range, customFrom, customTo),
        targetType: targetType === 'all' ? undefined : targetType,
        targetId: targetId || undefined,
      })
      setItems((current) => [...current, ...result.data.items])
      setPage(nextPage)
      setTotal(result.data.total)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load more history')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Broadcast History"
      subtitle="View notification delivery activity"
      width={720}
      loading={loading}
      className="broadcast-history-drawer"
    >
      <div className="broadcast-history-controls">
        <label className="broadcast-search"><Search size={17} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search broadcasts or ID…" /></label>
        <div className="broadcast-target-filter">
          <div className="broadcast-target-filter-tabs" role="group" aria-label="Filter by notification destination">
            {([
              ['all', 'All destinations'],
              ['product', 'Products'],
              ['service', 'Services'],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" className={targetType === value ? 'active' : ''} onClick={() => { setTargetType(value); setTargetId('') }}>
                {value === 'product' ? <Package size={14} /> : value === 'service' ? <Wrench size={14} /> : null}{label}
              </button>
            ))}
          </div>
          {targetType !== 'all' ? (
            <AdminSelect
              value={targetId}
              onChange={setTargetId}
              options={[{ value: '', label: `All ${targetType}s` }, ...targetOptions]}
              placeholder={targetsLoading ? 'Loading…' : `All ${targetType}s`}
              aria-label={`Choose ${targetType} history filter`}
            />
          ) : null}
        </div>
        <div className="broadcast-date-filter"><CalendarRange size={17} />{(['today', '7d', '30d', 'custom'] as RangeKey[]).map((value) => <button key={value} type="button" className={range === value ? 'active' : ''} onClick={() => setRange(value)}>{value === 'today' ? 'Today' : value === '7d' ? 'Last 7 Days' : value === '30d' ? 'Last 30 Days' : 'Custom Range'}</button>)}</div>
        {range === 'custom' ? <div className="broadcast-custom-range"><label>From<input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} /></label><label>To<input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} /></label></div> : null}
      </div>

      {error ? <div className="error-state-card"><p>{error}</p><button className="btn btn-ghost btn-sm" type="button" onClick={() => setReloadKey((value) => value + 1)}>Retry</button></div> : null}
      {loading && !items.length ? <div className="loading-skeleton">{[1, 2, 3].map((value) => <div className="skeleton-line" key={value} style={{ height: 120 }} />)}</div> : null}
      {!loading && !error && !items.length ? <div className="empty-state-card"><History className="empty-state-icon" /><h3>No broadcast runs found</h3><p>Try another date range or create a broadcast.</p></div> : null}
      <div className="broadcast-history-list">
        {items.map((run) => (
          <article className="broadcast-history-card" key={run.id}>
            <div className="broadcast-history-card-head"><div><h3>{run.title}</h3><code>{run.broadcastId}</code></div><span className={`status-badge ${statusClass(run.status)}`}>{run.status === 'sent' && !run.targeted ? 'No recipients' : statusLabel(run.status)}</span></div>
            <div className="broadcast-audiences">{run.audience.map(key => <span key={key}>{audienceLabels[key]}</span>)}</div>
            <p className="broadcast-run-time">{formatDate(run.scheduledFor, run.timezone)} · {run.timezone}</p>
            {run.clickTargetType !== 'section' ? <div className={`broadcast-history-target broadcast-history-target--${run.clickTargetType}`}>{run.clickTargetType === 'product' ? <Package size={14} /> : <Wrench size={14} />}<span>{run.clickTargetType === 'product' ? 'Product' : 'Service'} · {run.clickTargetLabel || run.clickTargetId}</span></div> : null}
            <div className="broadcast-history-metrics">
              <div><span>Targeted devices</span><strong>{run.targeted.toLocaleString()}</strong></div>
              <div><span>FCM accepted</span><strong>{run.fcmAccepted.toLocaleString()}</strong></div>
              <div><span>Failed</span><strong>{run.failed.toLocaleString()}</strong></div>
              <div><span>Opened</span><strong>{run.opened.toLocaleString()}</strong></div>
            </div>
            <div className="broadcast-history-card-foot"><span>{run.manualRepeat ? 'Manual repeat • same broadcast' : run.broadcastType === 'recurring' ? `Recurring • ${run.frequency || 'Repeat'}` : run.broadcastType === 'scheduled' ? 'Scheduled once' : 'Instant'}</span>{run.invalidTokens ? <span>{run.invalidTokens} invalid tokens deactivated</span> : null}</div>
            {run.failureSummary ? <p className="broadcast-failure-summary">{run.failureSummary}</p> : null}
          </article>
        ))}
      </div>
      {items.length < total ? <button className="btn btn-ghost broadcast-load-more" type="button" disabled={loading} onClick={loadMore}>{loading ? 'Loading…' : `Load more (${items.length} of ${total})`}</button> : null}
    </Drawer>
  )
}
