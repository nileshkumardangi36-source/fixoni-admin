import { useAdmin } from '../adminContext'
import { useEffect, useState } from 'react'
import { Megaphone } from 'lucide-react'
import { BroadcastCard, BroadcastSkeleton, type BroadcastAction } from '../components/broadcasts/BroadcastCard'
import { changeBroadcastState, deleteBroadcast, fetchBroadcasts, type Broadcast } from '../api/broadcasts'
import { BroadcastFormModal } from '../components/broadcasts/BroadcastFormModal'
import { BroadcastHistoryDrawer } from '../components/broadcasts/BroadcastHistoryDrawer'
import { showToast } from '../components/Toast'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { CREATE_BROADCAST_EVENT, VIEW_BROADCAST_HISTORY_EVENT } from '../layouts/AdminLayout'

export function BroadcastsPage() {
  const { can } = useAdmin()
  const [items, setItems] = useState<Broadcast[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Broadcast | null>(null)
  const [repeating, setRepeating] = useState<Broadcast | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [confirm, setConfirm] = useState<{ item: Broadcast; action: BroadcastAction } | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await fetchBroadcasts()
      setItems(result.data.items)
      setPage(1)
      setTotal(result.data.total)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load broadcasts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])
  useEffect(() => {
    const pending = items.filter((item) => ['scheduled', 'active', 'sending'].includes(item.status))
    if (!pending.length) return
    const nextRunTimes = pending.map((item) => item.nextRunAt ? new Date(item.nextRunAt).getTime() : Number.POSITIVE_INFINITY)
    const nearestRun = Math.min(...nextRunTimes)
    const sending = pending.some((item) => item.status === 'sending')
    const delay = sending
      ? 5_000
      : Number.isFinite(nearestRun)
        ? Math.min(5 * 60_000, Math.max(15_000, nearestRun - Date.now() + 2_000))
        : 60_000
    const id = window.setTimeout(() => {
      fetchBroadcasts()
        .then((result) => {
          setItems((current) => {
            const firstPageIds = new Set(result.data.items.map((item) => item.id))
            return [...result.data.items, ...current.filter((item) => !firstPageIds.has(item.id))]
          })
          setTotal(result.data.total)
        })
        .catch(() => {})
    }, delay)
    return () => window.clearTimeout(id)
  }, [items])
  useEffect(() => {
    const create = () => setCreateOpen(true)
    const history = () => setHistoryOpen(true)
    window.addEventListener(CREATE_BROADCAST_EVENT, create)
    window.addEventListener(VIEW_BROADCAST_HISTORY_EVENT, history)
    return () => {
      window.removeEventListener(CREATE_BROADCAST_EVENT, create)
      window.removeEventListener(VIEW_BROADCAST_HISTORY_EVENT, history)
    }
  }, [])

  function replace(item: Broadcast) {
    setItems((current) => {
      const exists = current.some((value) => value.id === item.id)
      return exists ? current.map((value) => value.id === item.id ? item : value) : [item, ...current]
    })
  }

  async function applyAction() {
    if (!confirm) return
    try {
      if (confirm.action === 'delete') {
        const result = await deleteBroadcast(confirm.item.id)
        setItems((current) => current.filter((item) => item.id !== confirm.item.id))
        setTotal((value) => Math.max(0, value - 1))
        showToast(
          result.data.hadOwnedImage && !result.data.imageDeleted && !result.data.imageShared
            ? 'Broadcast deleted; Cloudinary image cleanup could not be confirmed'
            : 'Broadcast, history, and unused media deleted',
          result.data.hadOwnedImage && !result.data.imageDeleted && !result.data.imageShared ? 'error' : 'success',
        )
        setConfirm(null)
        return
      }
      const result = await changeBroadcastState(confirm.item.id, confirm.action)
      replace(result.data)
      showToast(`Broadcast ${confirm.action === 'pause' ? 'paused' : confirm.action === 'resume' ? 'resumed' : 'cancelled'}`, 'success')
      setConfirm(null)
    } catch (actionError) {
      showToast(actionError instanceof Error ? actionError.message : 'Could not update broadcast', 'error')
    }
  }

  async function loadMore() {
    const nextPage = page + 1
    try {
      const result = await fetchBroadcasts(nextPage)
      setItems((current) => [...current, ...result.data.items.filter((item) => !current.some((value) => value.id === item.id))])
      setPage(nextPage)
      setTotal(result.data.total)
    } catch (loadError) {
      showToast(loadError instanceof Error ? loadError.message : 'Could not load more broadcasts', 'error')
    }
  }

  return (
    <div className="broadcast-page">
      <div className="broadcast-page-intro">
        <h2>All broadcasts</h2>
        <span>{items.length < total ? `${items.length} of ${total}` : `${total} total`}</span>
      </div>

      {error ? <div className="error-state-card panel"><p>{error}</p><button className="btn btn-ghost" type="button" onClick={load}>Retry</button></div> : null}
      {loading && <div className="broadcast-card-grid" aria-label="Loading broadcasts" aria-busy="true">
        {[1, 2, 3, 4].map(value => <BroadcastSkeleton key={value} />)}
      </div>}
      {!loading && !error && !items.length ? <div className="empty-state-card panel"><Megaphone size={32} className="empty-state-icon" /><h3>No broadcasts yet</h3><p>Create an instant, scheduled, or recurring notification.</p><button className="btn btn-primary" type="button" hidden={!can('broadcasts.edit')} onClick={() => setCreateOpen(true)}>Create broadcast</button></div> : null}

      {!loading && items.length > 0 && <div className="broadcast-card-grid">
        {items.map(item => (
          <BroadcastCard key={item.id} item={item}
            onEdit={() => setEditing(item)}
            onRepeat={() => setRepeating(item)}
            onAction={action => setConfirm({ item, action })}
          />
        ))}
      </div>}
      {!loading && items.length < total ? <button className="btn btn-ghost broadcast-load-more" type="button" onClick={loadMore}>Load more ({items.length} of {total})</button> : null}

      {createOpen ? <BroadcastFormModal key="create" open editing={null} onClose={() => setCreateOpen(false)} onSaved={(item) => { replace(item); setTotal((value) => value + 1); setCreateOpen(false); showToast('Broadcast created and queued', 'success') }} /> : null}
      {editing ? <BroadcastFormModal key={editing.id} open editing={editing} onClose={() => setEditing(null)} onSaved={(item) => { replace(item); const finalEdit = ['completed', 'failed', 'cancelled'].includes(editing.status); setEditing(null); showToast(finalEdit ? 'Broadcast content updated' : 'Future broadcast schedule updated', 'success') }} /> : null}
      {repeating ? <BroadcastFormModal key={`repeat-${repeating.id}`} open editing={null} template={repeating} onClose={() => setRepeating(null)} onSaved={(item) => { replace(item); setRepeating(null); showToast('Broadcast queued again on the same card', 'success') }} /> : null}
      <BroadcastHistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} />
      <ConfirmDialog
        open={Boolean(confirm)}
        onCancel={() => setConfirm(null)}
        onConfirm={applyAction}
        title={confirm?.action === 'delete' ? 'Delete broadcast permanently?' : confirm?.action === 'cancel' ? 'Cancel broadcast?' : confirm?.action === 'pause' ? 'Pause recurring broadcast?' : 'Resume recurring broadcast?'}
        message={confirm?.action === 'delete' ? 'The broadcast, its run history, open records, and unused Cloudinary image will be permanently deleted.' : confirm?.action === 'cancel' ? 'Future delivery will be cancelled. Existing run history remains available.' : confirm?.action === 'pause' ? 'No future occurrences will send until this broadcast is resumed.' : 'The next valid future occurrence will be scheduled.'}
        confirmLabel={confirm?.action === 'delete' ? 'Delete permanently' : confirm?.action === 'cancel' ? 'Cancel broadcast' : confirm?.action === 'pause' ? 'Pause broadcast' : 'Resume broadcast'}
        destructive={confirm?.action === 'cancel' || confirm?.action === 'delete'}
      />
    </div>
  )
}
