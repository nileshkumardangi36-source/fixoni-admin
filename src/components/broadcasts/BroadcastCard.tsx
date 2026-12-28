import { useState } from 'react'
import {
  ArrowUpRight, BriefcaseBusiness, CalendarClock, CircleCheck, CirclePause, CircleX,
  Clock3, ImageOff, Megaphone, Pause, Pencil, Play, Repeat2, Send, ShoppingBag, Trash2, XCircle, Zap,
} from 'lucide-react'
import { useAdmin } from '../../adminContext'
import type { Broadcast } from '../../api/broadcasts'
import { Modal } from '../ui/Modal'
import './broadcastCards.css'

const DAY_LABELS: Record<number, string> = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday' }

function formatDate(value: string | null, timezone?: string) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...(timezone ? { timeZone: timezone } : {}),
  }).format(new Date(value))
}

function formatClock(value: string) {
  const [hour, minute] = (value || '00:00').split(':').map(Number)
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date(2026, 0, 1, hour, minute))
}

function cadence(item: Broadcast) {
  if (item.type === 'instant') return 'Instant'
  if (item.type === 'scheduled') return 'Scheduled once'
  const schedule = item.schedule
  if (schedule.frequency === 'daily') return `Every day • ${formatClock(schedule.timeOfDay || '')}`
  if (schedule.frequency === 'weekly') {
    const days = (schedule.weekdays || []).map((day) => DAY_LABELS[day]).filter(Boolean).join(', ')
    return `Every ${days} • ${formatClock(schedule.timeOfDay || '')}`
  }
  return `Monthly on day ${schedule.dayOfMonth || '—'} • ${formatClock(schedule.timeOfDay || '')}`
}

function endLabel(item: Broadcast) {
  if (item.type !== 'recurring') return ''
  if (item.schedule.endMode === 'date') return `Ends ${item.schedule.endDate || '—'}`
  if (item.schedule.endMode === 'occurrences') return `Ends after ${item.schedule.maxOccurrences || '—'} occurrences`
  return 'No end date'
}

const statuses = {
  completed: ['Completed', CircleCheck],
  active: ['Active', Play],
  scheduled: ['Scheduled', Clock3],
  paused: ['Paused', CirclePause],
  sending: ['Sending', Send],
  cancelled: ['Cancelled', CircleX],
  failed: ['Failed', CircleX],
} as const

function customerDestination(item: Broadcast) {
  if (item.clickTargetType !== 'section') {
    const type = item.clickTargetType === 'product' ? 'Product' : 'Service'
    return type + ' · ' + (item.clickTargetLabel || item.clickTargetId)
  }
  return { home: 'Home', categories: 'Categories', orders: 'My orders', services: 'Services',
    cart: 'Cart', profile: 'Profile', wishlist: 'Wishlist' }[item.clickDestination] || 'Home'
}

function AudienceRows({ item }: { item: Broadcast }) {
  return (
    <div className="bc-routes">
      {(['CUSTOMER', 'TECHNICIAN'] as const).map(app => {
        const member = item.audience.includes(`${app}_MEMBER`)
        const guest = item.audience.includes(`${app}_GUEST`)
        if (!member && !guest) return null
        const customer = app === 'CUSTOMER'
        const Icon = customer ? ShoppingBag : BriefcaseBusiness
        const destination = customer ? customerDestination(item)
          : item.partnerDestination[0].toUpperCase() + item.partnerDestination.slice(1)
        return (
          <div className="bc-route" key={app}>
            <span className="bc-audience-app"><Icon size={16} />{customer ? 'Customer app' : 'Technician app'}</span>
            <span>{member && guest ? 'Signed in + guests' : member ? 'Signed in' : 'Guests'}</span>
            <span className="bc-route-link"><ArrowUpRight size={15} /><span>Opens {destination}</span></span>
          </div>
        )
      })}
    </div>
  )
}

function Artwork({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  return failed
    ? <span className="bc-missing" role="img" aria-label={alt + ' unavailable'}><ImageOff size={20} /></span>
    : <img loading="lazy" decoding="async" src={url} alt={alt} onError={() => setFailed(true)} />
}

function BroadcastMedia({ item, large = false }: { item: Broadcast; large?: boolean }) {
  if (!item.imageUrl && !item.thumbnailUrl) {
    return <span className="bc-art bc-text-only" aria-label="Text only"><Megaphone size={28} /></span>
  }
  return (
    <span className={large ? 'bc-art-full' : 'bc-art'}>
      {item.imageUrl && <span className="bc-banner"><Artwork key={item.imageUrl} url={item.imageUrl} alt="Banner" /></span>}
      {item.thumbnailUrl && <span className="bc-thumb"><Artwork key={item.thumbnailUrl} url={item.thumbnailUrl} alt="Thumbnail" /></span>}
    </span>
  )
}

export type BroadcastAction = 'pause' | 'resume' | 'cancel' | 'delete'

type Props = {
  item: Broadcast
  onEdit: () => void
  onRepeat: () => void
  onAction: (action: BroadcastAction) => void
}

export function BroadcastCard({ item, onEdit, onRepeat, onAction }: Props) {
  const { can } = useAdmin()
  const [preview, setPreview] = useState(false)
  const [status, StatusIcon] = statuses[item.status]
  const TimingIcon = item.type === 'instant' ? Zap : item.type === 'recurring' ? Repeat2 : CalendarClock
  const finished = ['completed', 'failed', 'cancelled'].includes(item.status)
  const editable = can('broadcasts.edit') && item.status !== 'sending'
  const canDelete = can('broadcasts.delete') && item.status !== 'sending'
  const summary = item.deliverySummary
  const metrics = [
    ['Runs', summary.runs],
    ['Targeted', summary.targeted],
    ['FCM accepted', summary.fcmAccepted],
    ['Opened', summary.opened],
  ] as const
  const timestamp = item.nextRunAt || item.lastRunAt
  return (
    <article className="broadcast-card">
      <header className="bc-card-top">
        <div className="bc-schedule">
          <TimingIcon size={15} />
          <div><strong>{cadence(item)}</strong>{item.type === 'recurring' && <small>{endLabel(item)}</small>}</div>
        </div>
        <span className="bc-status" data-status={item.status}><StatusIcon size={14} />{status}</span>
      </header>
      <button type="button" className="bc-content" onClick={() => setPreview(true)}
        aria-label={'Preview ' + item.title} aria-haspopup="dialog">
        <BroadcastMedia item={item} />
        <span className="bc-copy">
          <strong>{item.title}</strong>
          <span>{item.description}</span>
        </span>
      </button>
      <AudienceRows item={item} />
      <div className="bc-results">
        <dl className="bc-totals">
          {metrics.map(([label, count]) => (
            <div key={label}><dt>{label}</dt><dd>{(count ?? 0).toLocaleString('en-IN')}</dd></div>
          ))}
        </dl>
        {item.lastError && <p className="broadcast-card-error">{item.lastError}</p>}
      </div>
      <footer className="bc-card-footer">
        <div className="bc-dates">
          {timestamp && <span><b>{item.nextRunAt ? 'Next send' : 'Last sent'}</b> {formatDate(timestamp, item.timezone)}</span>}
          <span>Created {formatDate(item.createdAt, item.timezone)}</span>
        </div>
        {(editable || canDelete) && (
          <div className="bc-controls">
            {editable && (finished || item.type !== 'instant') &&
              <button type="button" onClick={onEdit}><Pencil size={15} />Edit</button>}
            {editable && item.status === 'completed' &&
              <button type="button" className="bc-repeat" onClick={onRepeat}><Repeat2 size={16} />Repeat</button>}
            {editable && item.type === 'recurring' && item.status === 'active' &&
              <button type="button" onClick={() => onAction('pause')}><Pause size={15} />Pause</button>}
            {editable && item.type === 'recurring' && item.status === 'paused' &&
              <button type="button" onClick={() => onAction('resume')}><Play size={15} />Resume</button>}
            {editable && !finished &&
              <button type="button" onClick={() => onAction('cancel')}><XCircle size={15} />Cancel</button>}
            {canDelete &&
              <button type="button" className="bc-remove" aria-label="Delete broadcast" title="Delete broadcast"
                onClick={() => onAction('delete')}><Trash2 size={16} /></button>}
          </div>
        )}
      </footer>
      {preview && <Modal open title="Broadcast preview" size="md" className="bc-inspect" onClose={() => setPreview(false)}>
        <BroadcastMedia item={item} large />
        <div><h3>{item.title}</h3><p>{item.description}</p></div>
        {item.imageUrl && <small>{item.showExpandedImage ? 'Banner shown when expanded' : 'Banner attached but hidden in notifications'}</small>}
        <AudienceRows item={item} />
        <small>{cadence(item)} · {item.timezone} {endLabel(item)}</small>
      </Modal>}
    </article>
  )
}

export function BroadcastSkeleton() {
  return <div className="broadcast-card bc-placeholder" aria-hidden="true">
    <div className="bc-card-top"><span className="skeleton-line" /><span className="skeleton-line" /></div>
    <div className="bc-content">
      <span className="bc-art skeleton-line" />
      <span className="bc-copy"><span className="skeleton-line" /><span className="skeleton-line" /></span>
    </div>
    <div className="skeleton-line" />
    <div className="skeleton-line" />
    <div className="bc-card-footer"><span className="skeleton-line" /><span className="skeleton-line" /></div>
  </div>
}
