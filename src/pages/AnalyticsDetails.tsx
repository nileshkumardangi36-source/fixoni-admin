import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Search, Star, X } from 'lucide-react'
import { apiRequest } from '../api/client'

type Context = { app: 'technician' | 'customer'; days: number; asOf: string; canDetails: boolean }
type Group = [string, number][]
type Account = {
  _id: string
  name: string
  email: string
  phone?: string
  profileImageUrl?: string
  avatarUrl?: string
  technicianId?: string
  status?: string
  source?: string
  isBlocked?: boolean
  city?: string
  state?: string
  district?: string
  createdAt: string
  emailVerified?: boolean
  phoneVerified?: boolean
  ageRange?: string
  ops?: {
    isOnline: boolean
    isAcceptingJobs: boolean
    serviceRadiusKm?: number
    maxConcurrentJobs?: number
  }
  progression?: { totalXp: number; level: number }
  acceptanceWindowStart?: string
  acceptanceWindowEnd?: string
  providerCapabilities?: { serviceId: string; labelSnapshot: string; status: string }[]
}
type Page = { size: number; page: number; total: number }
type Profile = Page & {
  person: Account
  services: { _id: string; name: string }[]
  bookings: Group
  orders: Group
  offers: Group
  lastVisit?: string
  earnings: number
  fees: number
  payout: number
  paid: number
  productReviews: number
  recentBookings: {
    requestId: string
    serviceSnapshot?: { name: string }
    statusSummary: string
    createdAt: string
  }[]
  recentOrders: { orderNumber: string; pricing?: { total: number }; status: string; createdAt: string }[]
  ratings: Group
  count: number
  average: number | null
  reviews: {
    _id: string
    createdAt: string
    bookingId?: { serviceSnapshot?: { name: string }; requestId: string }
    customerId?: { name: string }
    rating: number
    comment: string
    status: string
  }[]
}
type Entry = {
  label: string
  reference?: string
  account?: string
  count: number
  amount?: number
  fee?: number
  rating?: number
  orders?: number
  accepted?: number
  completed?: number
  failed?: number
}
type Summary = Page & { unit: string; items: Entry[]; count: number; amount: number }
const money = (n: number) => n.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })
const date = (s: string) =>
  new Date(s).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
const count = (rows: Group) => rows.reduce((sum, [, n]) => sum + n, 0)
const title = (s?: string) => s?.replaceAll('_', ' ').toLowerCase() || 'Unspecified'

function useDetail<T>(path: string, query: Record<string, string | number>, delay = 0) {
  const [attempt, retry] = useState(0)
  const [result, set] = useState<{ key: string; data?: T; error?: boolean }>()
  const params = JSON.stringify(query)
  const key = path + params + attempt
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      apiRequest<{ data: T }>('/admin/analytics/' + path, {
        query: JSON.parse(params),
        signal: controller.signal,
      })
        .then((r) => {
          if (!controller.signal.aborted) set({ key, data: r.data })
        })
        .catch(() => {
          if (!controller.signal.aborted) set({ key, error: true })
        })
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [path, key, params, delay])
  const current = result?.key === key ? result : undefined
  return {
    data: current?.data,
    placeholder: current?.error ? (
      <div role="alert" className="ad-blank">
        Unable to load details. <button onClick={() => retry((n) => n + 1)}>Retry</button>
      </div>
    ) : (
      <div role="status" className="ad-blank">
        Loading…
      </div>
    ),
  }
}

function Pager({
  page,
  total,
  size,
  change,
}: {
  page: number
  total: number
  size: number
  change: (n: number) => void
}) {
  const pages = Math.ceil(total / size)
  if (pages < 2) return null
  return (
    <div className="ad-pages">
      <button disabled={page <= 1} aria-label="Previous page" onClick={() => change(page - 1)}>
        <ChevronLeft size={17} />
      </button>
      {page} / {pages}
      <button disabled={page >= pages} aria-label="Next page" onClick={() => change(page + 1)}>
        <ChevronRight size={17} />
      </button>
    </div>
  )
}
function Identity({ person: p }: { person: Account }) {
  const image = p.profileImageUrl || p.avatarUrl
  return (
    <div className="ad-person">
      <span className="ad-avatar">
        {image ? <img src={image} alt="" /> : p.name?.trim()[0]?.toUpperCase() || '•'}
      </span>
      <div>
        <strong>{p.name || 'Unnamed account'}</strong>
        <small>{[p.technicianId, p.email].filter(Boolean).join(' · ')}</small>
      </div>
    </div>
  )
}
function Status({ list, label }: { list: Group; label: string }) {
  return (
    <section className="ad-box">
      <h4>
        {label} · {count(list)}
      </h4>
      {list.length ? (
        list.map(([key, n]) => (
          <div className="ad-line" key={key}>
            <span className="ad-cap">{title(key)}</span>
            <b>{n}</b>
          </div>
        ))
      ) : (
        <small>No activity recorded</small>
      )}
    </section>
  )
}
function ProfileView({ app, id }: { app: Context['app']; id: string }) {
  const [page, setPage] = useState(1)
  const { data: d, placeholder } = useDetail<Profile>('accounts/' + id, { app, page })
  const reviews = useRef<HTMLElement>(null)
  const previousPage = useRef(page)
  useEffect(() => {
    if (d && previousPage.current !== page) {
      reviews.current?.scrollIntoView({ block: 'start' })
      previousPage.current = page
    }
  }, [d, page])
  if (!d) return placeholder
  const p = d.person
  const tech = app === 'technician'
  const completed = d.bookings.find(([s]) => s === 'COMPLETED')?.[1] || 0
  const labels = tech
    ? [
        ['Net earnings', money(d.earnings)],
        ['Platform fees', money(d.fees)],
        ['Paid out', money(d.payout)],
        ['Jobs completed', completed],
        ['XP', p.progression?.totalXp ?? 0],
        ['Level', p.progression?.level ?? '—'],
      ]
    : [
        ['Total paid', money(d.paid)],
        ['Product reviews', d.productReviews],
        ['Services completed', completed],
      ]
  const details = [
    ['Account ID', p.technicianId || p._id],
    ['Joined', date(p.createdAt)],
    ['Phone', p.phone || 'Not provided'],
    ['Last recorded visit', d.lastVisit ? date(d.lastVisit) : 'No recent data'],
    ...(tech
      ? [
          ['Approval', p.status],
          ['Access', p.isBlocked ? 'Blocked' : 'Enabled'],
          ['Location', [p.city, p.district, p.state].filter(Boolean).join(', ')],
          [
            'Availability',
            !p.ops?.isOnline
              ? 'Offline'
              : p.ops.isAcceptingJobs
                ? 'Online · accepting jobs'
                : 'Online · paused',
          ],
          ['Hours', [p.acceptanceWindowStart, p.acceptanceWindowEnd].filter(Boolean).join(' – ')],
          ['Service radius', p.ops?.serviceRadiusKm ? p.ops.serviceRadiusKm + ' km' : null],
          ['Concurrent job limit', p.ops?.maxConcurrentJobs],
          ['Added by', p.source === 'admin' ? 'Admin' : 'Application'],
          ['Phone verified', p.phoneVerified ? 'Yes' : 'No'],
          ['Email verified', p.emailVerified ? 'Yes' : 'No'],
        ]
      : []),
  ]
  return (
    <>
      <section className="ad-box ad-hero">
        <Identity person={p} />
        <div className="ad-facts">
          {details.map(([label, val]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{val || '—'}</strong>
            </div>
          ))}
        </div>
      </section>
      <h4>Lifetime activity</h4>
      <div className="ad-facts ad-metrics">
        {labels.map(([label, val]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{val}</strong>
          </div>
        ))}
      </div>
      <div className="ad-two">
        <Status label={tech ? 'Job offers' : 'Product orders'} list={tech ? d.offers : d.orders} />
        <Status label={tech ? 'Assigned bookings' : 'Bookings'} list={d.bookings} />
      </div>
      {tech && (
        <section className="ad-box">
          <h4>Services & skills</h4>
          {!d.services.length && !p.providerCapabilities?.length && <small>No services linked</small>}
          {p.providerCapabilities?.map((c, i) => (
            <div className="ad-line" key={i}>
              <span>
                {c.labelSnapshot || d.services.find((s) => s._id === c.serviceId)?.name || 'Service'}
              </span>
              <b className="ad-cap">{title(c.status)}</b>
            </div>
          ))}
          {d.services
            .filter((s) => !p.providerCapabilities?.some((c) => c.serviceId === s._id))
            .map((s) => (
              <div className="ad-line" key={s._id}>
                {s.name}
                <small>Listed</small>
              </div>
            ))}
        </section>
      )}
      <section className="ad-box" ref={reviews}>
        <div className="ad-line">
          <h4>
            {tech ? 'Customer reviews' : 'Service reviews given'} · {d.count}
          </h4>
          <strong className="ad-score">
            <Star size={15} fill="currentColor" />
            {d.average?.toFixed(2) ?? '—'} / 5
          </strong>
        </div>
        {d.count > 0 && (
          <div className="ad-stars">
            {[5, 4, 3, 2, 1].map((n) => {
              const total = d.ratings.find(([k]) => Number(k) === n)?.[1] || 0
              return (
                <div key={n}>
                  {n} ★ <progress value={total} max={d.count} />
                  {total}
                </div>
              )
            })}
          </div>
        )}
        {!d.count && <small>No service reviews yet</small>}
        {d.reviews.map((r) => (
          <article key={r._id} className="ad-review">
            <div className="ad-line">
              <strong>{r.customerId?.name || 'Customer'}</strong>
              <span className="ad-score" aria-label={r.rating + ' stars'}>
                {'★'.repeat(r.rating)}
                {'☆'.repeat(5 - r.rating)}
              </span>
            </div>
            <small>
              {[r.bookingId?.serviceSnapshot?.name, r.bookingId?.requestId, date(r.createdAt), r.status]
                .filter(Boolean)
                .join(' · ')}
            </small>
            <p>{r.comment || 'Rating only'}</p>
          </article>
        ))}
        <Pager page={page} size={d.size} total={d.count} change={setPage} />
      </section>
      {d.recentBookings.length > 0 && (
        <section className="ad-box">
          <h4>Latest bookings</h4>
          {d.recentBookings.map((b) => (
            <div className="ad-line" key={b.requestId}>
              <div>
                {b.serviceSnapshot?.name}
                <small>
                  {b.requestId} · {date(b.createdAt)}
                </small>
              </div>
              <b className="ad-cap">{title(b.statusSummary)}</b>
            </div>
          ))}
        </section>
      )}
      {d.recentOrders.length > 0 && (
        <section className="ad-box">
          <h4>Latest orders</h4>
          {d.recentOrders.map((o) => (
            <div key={o.orderNumber} className="ad-line">
              <div>
                {o.orderNumber}
                <small>
                  {date(o.createdAt)} · {title(o.status)}
                </small>
              </div>
              <b>{money(o.pricing?.total ?? 0)}</b>
            </div>
          ))}
        </section>
      )}
    </>
  )
}

export function Accounts({
  app,
  selected,
  close,
}: {
  app: Context['app']
  selected: string
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [id, select] = useState(selected)
  const [q, search] = useState('')
  const [page, setPage] = useState(1)
  const { data, placeholder } = useDetail<Page & { items: Account[] }>('accounts', { app, page, q }, 160)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const name = app === 'customer' ? 'Customer' : 'Technician'
  return (
    <dialog
      ref={dialog}
      className="ad-dialog"
      aria-label={name + ' accounts'}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="ad-shell">
        <header>
          {id && (
            <button aria-label="All accounts" onClick={() => select('')}>
              <ArrowLeft size={18} />
            </button>
          )}
          <h3>
            {name} {id ? 'profile' : 'accounts'}
          </h3>
          <button aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div className="ad-content" key={id}>
          {id ? (
            <ProfileView app={app} id={id} />
          ) : (
            <>
              <label>
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Search by name, email, phone or ID"
                  aria-label="Find account"
                  value={q}
                  onChange={(e) => {
                    search(e.target.value)
                    setPage(1)
                  }}
                />
              </label>
              {!data ? (
                placeholder
              ) : (
                <>
                  <small>
                    {data.total} {data.total === 1 ? 'account' : 'accounts'} · All time
                  </small>
                  {!data.total && <div className="ad-blank">No matching accounts</div>}
                  {data.items.map((p) => (
                    <button className="ad-account" key={p._id} onClick={() => select(p._id)}>
                      <Identity person={p} />
                      <span className="ad-cap">
                        {p.isBlocked ? 'Blocked' : p.status || date(p.createdAt)}
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                  <Pager {...data} change={setPage} />
                </>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}

const quantity = (n: number, label: string) =>
  n.toLocaleString('en-IN') + ' ' + (n === 1 ? label.replace(/s$/, '') : label)

export function DetailList({
  context: d,
  metric,
  day,
  open,
}: {
  context: Context
  metric: string
  day?: string
  open: (id: string) => void
}) {
  const [page, setPage] = useState(1)
  const { data, placeholder } = useDetail<Summary>(
    'breakdown',
    { app: d.app, days: d.days, asOf: d.asOf, metric, page, ...(day ? { day } : {}) },
    day ? 95 : 0,
  )
  if (!data) return placeholder
  if (!data.total) return <div className="ad-blank">No activity in this period</div>
  return (
    <>
      <div className="ad-total">
        {quantity(data.count, data.unit)}
        {data.items[0]?.amount != null ? ' · ' + money(data.amount) : ''}
      </div>
      {data.items.map((r, i) => {
        const meta = [
          r.reference,
          r.amount != null ? quantity(r.count, data.unit) : '',
          r.orders != null ? quantity(r.orders, 'orders') : '',
          r.accepted != null ? r.accepted + ' accepted' : '',
          r.completed != null ? r.completed + ' completed' : '',
          r.failed != null ? r.failed + ' expired or unmatched' : '',
          r.fee != null ? money(r.fee) + ' fee' : '',
          r.rating != null ? r.rating.toFixed(2) + ' / 5' : '',
        ]
          .filter(Boolean)
          .join(' · ')
        const content = (
          <>
            <div>
              <strong>{r.label}</strong>
              {meta && <small>{meta}</small>}
            </div>
            <b>{r.amount == null ? r.count : money(r.amount)}</b>
          </>
        )
        return r.account ? (
          <button className="ad-result" key={i} onClick={() => open(r.account!)}>
            {content}
            <ArrowUpRight size={14} />
          </button>
        ) : (
          <div className="ad-result" key={i}>
            {content}
          </div>
        )
      })}
      <Pager {...data} change={setPage} />
    </>
  )
}
