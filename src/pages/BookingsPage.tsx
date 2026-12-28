import { RecordFilters } from '../components/ui/RecordFilters'
import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, MapPin, X } from 'lucide-react'
import {
  fetchAdminBooking,
  fetchAdminBookings,
  type AdminBookingDetail,
  type AdminBookingListItem,
} from '../api/bookings'
import { showToast } from '../components/Toast'
import { Drawer } from '../components/ui/Drawer'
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

function bookingStatusVariant(
  label: string,
): 'warning' | 'success' | 'neutral' | 'danger' {
  const s = label.toLowerCase()
  if (s.includes('pending') || s.includes('searching') || s.includes('scheduled')) {
    return 'warning'
  }
  if (s.includes('completed') || s.includes('confirmed') || s === 'paid') {
    return 'success'
  }
  if (s.includes('fail') || s.includes('cancel') || s.includes('expir')) return 'danger'
  return 'neutral'
}

function paymentVariant(label: string): 'warning' | 'success' | 'neutral' | 'danger' {
  const s = label.toLowerCase()
  if (s === 'paid') return 'success'
  if (s.includes('pending') || s.includes('processing')) return 'warning'
  if (s.includes('fail') || s.includes('expir')) return 'danger'
  return 'neutral'
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'searching', label: 'Searching Provider' },
  { value: 'payment_pending', label: 'Payment Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'active', label: 'Active' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'No provider found' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
]

const PAYMENT_FILTERS = [
  { value: 'all', label: 'All payments' },
  { value: 'PENDING', label: 'Payment Pending' },
  { value: 'PAID', label: 'Paid' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'NOT_STARTED', label: 'Not started' },
]

const FULFILLMENT_FILTERS = [
  { value: 'all', label: 'All types' },
  { value: 'HOME_VISIT', label: 'Home visit' },
  { value: 'REMOTE_DIGITAL', label: 'Remote' },
  { value: 'CUSTOMER_TO_WORKSHOP', label: 'Workshop repair' },
  { value: 'WORKSHOP_TO_CUSTOMER', label: 'Custom / delivery' },
]

function addressLine(loc: AdminBookingDetail['location']) {
  return [
    loc.line1,
    loc.line2,
    loc.landmark,
    loc.city,
    loc.district,
    loc.state,
    loc.pincode,
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .join(', ')
}

export function BookingsPage() {
  const [items, setItems] = useState<AdminBookingListItem[]>([])
  const [summary, setSummary] = useState({ total: 0, paymentPending: 0, searching: 0, active: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('all')
  const [paymentStatus, setPaymentStatus] = useState('all')
  const [fulfillmentType, setFulfillmentType] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<AdminBookingDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q.trim()), 350)
    return () => window.clearTimeout(t)
  }, [q])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminBookings({
        q: debouncedQ,
        status,
        paymentStatus,
        fulfillmentType,
        from,
        to,
        page: 1,
        limit: 50,
      })
      setItems(res.data.items || [])
      setSummary(res.data.summary || { total: 0, paymentPending: 0, searching: 0, active: 0 })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [debouncedQ, status, paymentStatus, fulfillmentType, from, to])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    let cancelled = false
    setDetailLoading(true)
    void fetchAdminBooking(selectedId)
      .then((res) => {
        if (!cancelled) setDetail(res.data)
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : 'Could not load booking', 'error')
          setSelectedId(null)
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedId])


  return (
    <div className="page-stack bookings-view">
      <div className="booking-stats">
        {[
          { label: 'Total', value: summary.total },
          { label: 'Searching', value: summary.searching },
          { label: 'Payment pending', value: summary.paymentPending },
          { label: 'Active', value: summary.active },
        ].map((card) => (
          <div key={card.label} className="panel" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>{card.label}</div>
            <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className="panel" style={{ padding: 16, marginBottom: 16 }}>
        <RecordFilters query={q} setQuery={setQ} placeholder="Booking ID, customer, phone or service"
          from={from} to={to} setFrom={setFrom} setTo={setTo}
          filters={[
            { label: 'Status', value: status, change: setStatus, options: STATUS_FILTERS },
            { label: 'Payment', value: paymentStatus, change: setPaymentStatus, options: PAYMENT_FILTERS },
            { label: 'Fulfillment', value: fulfillmentType, change: setFulfillmentType, options: FULFILLMENT_FILTERS },
          ]}
        />
      </div>

      {loading ? (
        <LoadingSkeleton lines={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={28} />}
          title="No bookings found"
          description="Try another search or clear filters."
        />
      ) : (
        <div className="panel records-wrap">
          <table className="record-table booking-list">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Customer</th>
                <th>Service</th>
                <th>Provider</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Amount</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr
                  key={row.bookingId}
                  tabIndex={0}
                  onKeyDown={event => { if (event.key === 'Enter') setSelectedId(row.bookingId) }}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedId(row.bookingId)}
                >
                  <td data-label="Booking ID">
                    <div style={{ fontWeight: 700 }}>{row.requestId || row.bookingId.slice(-8)}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>{row.bookingId}</div>
                  </td>
                  <td data-label="Customer">
                    <div style={{ fontWeight: 600 }}>{row.customer?.name || '—'}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {row.customer?.phone || row.customer?.email || ''}
                    </div>
                  </td>
                  <td data-label="Service">
                    <div>{row.serviceName || '—'}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{row.fulfillmentLabel}</div>
                  </td>
                  <td data-label="Provider">{row.provider?.name || '—'}</td>
                  <td data-label="Status">
                    <StatusBadge status={row.bookingStatus} variant={bookingStatusVariant(row.bookingStatus)} />
                  </td>
                  <td data-label="Payment">
                    <StatusBadge status={row.paymentStatus} variant={paymentVariant(row.paymentStatus)} />
                  </td>
                  <td data-label="Amount">{row.paymentStatusRaw === 'NOT_STARTED' ? 'Est. ' : ''}{formatInr(row.amount)}</td>
                  <td data-label="Date">
                    {row.preferredStartAt
                      ? formatWhen(row.preferredStartAt)
                      : formatWhen(row.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        side="left"
        title={detail?.requestId || 'Booking details'}
        width={440}
      >
        {detailLoading || !detail ? (
          <LoadingSkeleton lines={10} />
        ) : (
          <div style={{ display: 'grid', gap: 18, paddingBottom: 24 }}>
            <section style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Booking summary</h3>
              <div className="panel" style={{ padding: 14, display: 'grid', gap: 8 }}>
                <Row label="Booking ID" value={detail.requestId || detail.bookingId} />
                <Row label="Service" value={detail.serviceName} />
                <Row label="Fulfillment" value={detail.fulfillmentLabel} />
                <Row label="Status" value={detail.bookingStatus} />
                <Row
                  label="Created"
                  value={formatWhen(detail.createdAt)}
                />
                {detail.schedule?.preferredStartAt ? (
                  <Row label="Scheduled" value={formatWhen(detail.schedule.preferredStartAt)} />
                ) : null}
              </div>
            </section>

            <section style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Customer</h3>
              <PersonCard
                name={detail.customer?.name || '—'}
                photo={detail.customer?.avatarUrl}
                lines={[
                  detail.customer?.phone,
                  detail.customer?.email,
                  detail.customer?.id ? `ID ${detail.customer.id}` : '',
                ]}
              />
            </section>

            <section style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Service provider</h3>
              <PersonCard
                name={detail.provider?.name || 'Unassigned'}
                photo={detail.provider?.photoUrl}
                lines={[
                  detail.provider?.assignmentState,
                  detail.provider?.id ? `ID ${detail.provider.id}` : '',
                ]}
              />
            </section>

            <section style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Location</h3>
              <div className="panel" style={{ padding: 14 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <MapPin size={16} style={{ marginTop: 2, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{addressLine(detail.location) || '—'}</div>
                    {detail.location.lat != null && detail.location.lng != null ? (
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>
                        {detail.location.lat.toFixed(5)}, {detail.location.lng.toFixed(5)}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            <section style={{ display: 'grid', gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Payment</h3>
              <div className="panel" style={{ padding: 14, display: 'grid', gap: 8 }}>
                <Row label="Payment status" value={detail.payment.status} />
                <Row label={detail.payment.statusRaw === 'NOT_STARTED' ? 'Estimated base price' : 'Amount'} value={formatInr(detail.payment.amount)} />
                {detail.selection && <Row label="Selection" value={detail.selection} />}
                <Row label="Gateway" value={detail.payment.gateway || 'Razorpay'} />
                {detail.payment.orderId ? (
                  <Row label="Order ID" value={detail.payment.orderId} />
                ) : null}
                {detail.payment.paymentId ? (
                  <Row label="Payment ID" value={detail.payment.paymentId} />
                ) : null}
                {detail.payment.paidAt ? (
                  <Row label="Paid at" value={formatWhen(detail.payment.paidAt)} />
                ) : null}
                {detail.payment.statusRaw === 'PENDING' || detail.payment.statusRaw === 'FAILED' ? (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                    {detail.payment.failureReason ||
                      'Waiting for the customer to complete secure checkout.'}
                  </p>
                ) : null}
              </div>
            </section>

            {detail.dispatch?.length ? <section style={{display:'grid',gap:10}}>
              <h3 style={{margin:0,fontSize:15}}>Provider offers</h3>
              {detail.dispatch.map(offer => <div className="panel" key={offer.id} style={{padding:14,display:'grid',gap:8}}>
                <Row label="Provider" value={offer.provider} />
                <Row label="Offer status" value={offer.status} />
                <Row label="Sent" value={formatWhen(offer.sentAt)} />
                <Row label="Deadline" value={formatWhen(offer.deadlineAt)} />
                {offer.respondedAt && <Row label="Recorded" value={formatWhen(offer.respondedAt)} />}
              </div>)}
            </section> : null}

            {detail.timeline?.length || detail.steps?.length ? (
              <section style={{ display: 'grid', gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 15 }}>Timeline</h3>
                <div className="panel" style={{ padding: 14, display: 'grid', gap: 12 }}>
                  {(detail.steps?.length ? detail.steps : detail.timeline).map((step) => {
                    const state =
                      'state' in step ? String((step as { state?: string }).state || '') : ''
                    const label = step.label
                    const at = step.at
                    const done = state === 'done' || state === 'active'
                    return (
                      <div key={`${label}-${at || ''}`} style={{ display: 'flex', gap: 10 }}>
                        <div
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 99,
                            marginTop: 5,
                            background:
                              state === 'done'
                                ? 'var(--success, #16a34a)'
                                : state === 'active'
                                  ? 'var(--primary)'
                                  : 'var(--border)',
                          }}
                        />
                        <div>
                          <div style={{ fontWeight: done ? 700 : 500 }}>{label}</div>
                          {at ? (
                            <div style={{ fontSize: 12, color: 'var(--muted)' }}>{formatWhen(at)}</div>
                          ) : null}
                          {'description' in step && (step as { description?: string }).description ? (
                            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                              {(step as { description?: string }).description}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                  {!detail.steps?.length && !detail.timeline?.length ? (
                    <div style={{ color: 'var(--muted)', fontSize: 13 }}>No timeline yet.</div>
                  ) : null}
                </div>
              </section>
            ) : null}

            <button className="btn" type="button" onClick={() => setSelectedId(null)}>
              <X size={14} /> Close
            </button>
          </div>
        )}
      </Drawer>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ color: 'var(--muted)', fontSize: 13 }}>{label}</span>
      <span style={{ fontWeight: 600, fontSize: 13, textAlign: 'right' }}>{value || '—'}</span>
    </div>
  )
}

function PersonCard({
  name,
  photo,
  lines,
}: {
  name: string
  photo?: string
  lines: Array<string | undefined>
}) {
  return (
    <div className="panel" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 999,
          background: 'var(--surface-2, #f3f4f6)',
          overflow: 'hidden',
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          fontWeight: 800,
        }}
      >
        {photo ? (
          <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          (name || '?').slice(0, 1).toUpperCase()
        )}
      </div>
      <div>
        <div style={{ fontWeight: 700 }}>{name}</div>
        {lines
          .map((l) => String(l || '').trim())
          .filter(Boolean)
          .map((l) => (
            <div key={l} style={{ fontSize: 12, color: 'var(--muted)' }}>
              {l}
            </div>
          ))}
      </div>
    </div>
  )
}
