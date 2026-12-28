import { Accounts, DetailList } from './AnalyticsDetails'
import { useEffect, useState } from 'react'
import {
  Activity,
  BriefcaseBusiness,
  CircleUserRound,
  RefreshCw,
  ShoppingBag,
  UserPlus,
  UsersRound,
  Wallet,
} from 'lucide-react'
import { apiRequest } from '../api/client'

type App = 'customer' | 'technician'
type Day = {
  day: string
  visits: number | null
  signups: number
  volume: number
  secondary: number
  amount: number
}
type Series = Exclude<keyof Day, 'day'>
type Counts = [string, number][]
type Report = {
  app: App
  canDetails: boolean
  days: number
  asOf: string
  since: string | null
  total: number
  signups: number
  visits: number
  guests: number
  active: number
  volume: number
  secondary: number
  amount: number
  paymentCount: number
  extra: number
  extraCount: number
  fee: number
  daily: Day[]
  status: Counts
  other: Counts
}
const number = (v: number) => v.toLocaleString('en-IN')
const money = (v: number) => v.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })
const dayText = (day: string) =>
  new Date(day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const colors = ['#3268ed', '#08a18c', '#8259db', '#ed8937', '#e0577e', '#268cb9']

function Breakdown({ title, rows, caption }: { title: string; rows: Counts; caption: string }) {
  const count = rows.reduce((a, [, n]) => a + n, 0)
  return (
    <section className="aa-panel">
      <div className="aa-line">
        <h3>{title}</h3>
        <strong>{number(count)}</strong>
      </div>
      <small>{caption}</small>
      {!count && <p className="aa-empty">No records to display</p>}
      {rows.map(([name, n], i) => (
        <div className="aa-stat" key={name}>
          <div className="aa-line">
            <span>{name.toLowerCase().replaceAll('_', ' ')}</span>
            <strong>
              {number(n)} <small>{((100 * n) / count).toFixed(1)}%</small>
            </strong>
          </div>
          <div className="aa-track">
            <div style={{ width: (100 * n) / count + '%', background: colors[i % colors.length] }} />
          </div>
        </div>
      ))}
    </section>
  )
}

function Trend({ data, customer, open }: { data: Report; customer: boolean; open: (id: string) => void }) {
  const [metric, setMetric] = useState<Series>('volume')
  const [below, setBelow] = useState(false)
  const showDay = (i: number, button: HTMLButtonElement) => {
    const rect = button.getBoundingClientRect()
    setBelow(rect.top < Math.min(310, innerHeight * 0.38) + 12 && innerHeight - rect.bottom > rect.top)
    setHover(i)
  }
  const [pinned, pin] = useState(false)
  const [hover, setHover] = useState<number>()
  const labels: Record<Series, string> = {
    visits: 'App visits',
    signups: 'New accounts',
    volume: customer ? 'Product orders' : 'Job offers',
    secondary: customer ? 'Service bookings' : 'Earning credits',
    amount: customer ? 'Paid amount' : 'Net earnings',
  }
  const amounts = data.daily.map((d) => d[metric])
  const peak = Math.max(0, ...amounts.map((n) => n ?? 0))
  const value = (n: number | null) =>
    n === null ? 'Not tracked' : metric === 'amount' ? money(n) : number(n)
  const total =
    metric === 'amount'
      ? data.amount + (customer ? data.extra : 0)
      : metric === 'visits' && !data.since
        ? null
        : data[metric]
  const active = hover === undefined ? undefined : data.daily[hover]
  const step = Math.max(1, Math.ceil(data.days / 5))
  return (
    <section className="aa-panel aa-trend">
      <div className="aa-line">
        <h3>Daily activity</h3>
        <select
          aria-label="Chart metric"
          value={metric}
          onChange={(e) => {
            setMetric(e.target.value as Series)
            pin(false)
            setHover(undefined)
          }}
        >
          {Object.entries(labels).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="aa-value">{value(active ? active[metric] : total)}</div>
      <small>
        {active ? dayText(active.day) : 'Period total'} · {labels[metric]}
      </small>
      <div
        className="ad-plot"
        onPointerLeave={() => {
          if (!pinned) setHover(undefined)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            pin(false)
            setHover(undefined)
          }
        }}
      >
        <div className="aa-chart">
          {data.daily.map((day, i) => {
            const n = amounts[i]
            const label = dayText(day.day) + ' · ' + value(n)
            return (
              <button
                type="button"
                key={day.day}
                aria-label={label}
                aria-pressed={i === hover}
                onPointerEnter={(e) => {
                  if (!pinned && e.pointerType !== 'touch') showDay(i, e.currentTarget)
                }}
                onFocus={(e) => {
                  if (!pinned) showDay(i, e.currentTarget)
                }}
                onClick={(e) => {
                  showDay(i, e.currentTarget)
                  pin(true)
                }}
              >
                <span
                  style={{ height: n === null ? '100%' : n && peak ? (n / peak) * 100 + '%' : '2px' }}
                  className={n === null ? 'missing' : n ? 'bar' : 'zero'}
                />
              </button>
            )
          })}
        </div>
        {active && (
          <div
            className={
              'ad-pop ' + (below ? 'ad-below ' : '') + ((hover ?? 0) < data.days / 2 ? 'ad-right' : '')
            }
            role="region"
            aria-label="Daily breakdown"
          >
            <div className="aa-line">
              <strong>
                {dayText(active.day)} · {labels[metric]}
              </strong>
              <button
                aria-label="Close breakdown"
                onClick={() => {
                  pin(false)
                  setHover(undefined)
                }}
              >
                ×
              </button>
            </div>
            {active[metric] === null ? (
              <small>Tracking had not started on this day.</small>
            ) : (
              <DetailList
                key={active.day + metric}
                context={data}
                day={active.day}
                metric={metric}
                open={open}
              />
            )}
          </div>
        )}
      </div>
      <div className="aa-axis">
        {data.daily.map(({ day }, i) =>
          i === data.days - 1 || (i % step === 0 && data.days - 1 - i >= step * 0.65) ? (
            <span key={day} style={{ left: `${((i + 0.5) * 100) / data.days}%` }}>
              {dayText(day)}
            </span>
          ) : null,
        )}
      </div>
      <small>
        {metric === 'visits'
          ? 'Striped days have no tracking data.'
          : metric === 'amount'
            ? customer
              ? 'Product and service payments by paid date.'
              : 'Net service credits by ledger date.'
            : 'Select a bar to inspect the daily count.'}
      </small>
    </section>
  )
}

function Indicators({ data: d }: { data: Report }) {
  const customer = d.app === 'customer'
  function rate(name: string, rows: Counts, status: string, label: string) {
    const total = rows.reduce((n, r) => n + r[1], 0)
    const hit = rows.find(([key]) => key.toUpperCase() === status)?.[1] ?? 0
    return [
      name,
      total ? ((100 * hit) / total).toFixed(1) + '%' : '—',
      number(hit) + ' of ' + number(total) + ' ' + label,
    ]
  }
  const summary = [
    [
      customer ? 'Average paid order' : 'Average net credit',
      d.paymentCount ? money(d.amount / d.paymentCount) : '—',
      customer ? 'Product payments in this period' : 'After platform fees',
    ],
    customer
      ? rate('Orders delivered', d.status, 'DELIVERED', 'orders placed')
      : rate('Offers accepted', d.status, 'ACCEPTED', 'offers issued'),
    customer
      ? rate('Bookings completed', d.other, 'COMPLETED', 'bookings made')
      : rate('Offers expired', d.status, 'EXPIRED', 'offers issued'),
  ]
  return (
    <section className="aa-panel ad-insights" aria-label="Period indicators">
      {summary.map(([name, value, label]) => (
        <div key={name}>
          <h3>{name}</h3>
          <strong>{value}</strong>
          <small>{label}</small>
        </div>
      ))}
    </section>
  )
}

function Dashboard({ data: d }: { data: Report }) {
  const customer = d.app === 'customer'
  const [selected, select] = useState<string>()
  const open = (id: string) => select(id)
  const cards = [
    [UsersRound, 'Total accounts', number(d.total), 'All accounts to date'],
    [UserPlus, 'New accounts', number(d.signups), 'Created in this period'],
    [
      Activity,
      'App visits',
      d.since ? number(d.visits) : '—',
      d.since ? number(d.guests) + ' guest visits' : 'Awaiting first visit',
    ],
    [CircleUserRound, 'Active accounts', d.since ? number(d.active) : '—', 'Unique signed-in visitors'],
  ] as const
  return (
    <>
      <div className="aa-cards">
        {cards.map(([Icon, title, value, note], i) => (
          <div className={'aa-panel aa-kpi' + (i === 0 && d.canDetails ? ' ad-action' : '')} key={title}>
            {i === 0 && d.canDetails && <button aria-label="View all accounts" onClick={() => open('')} />}

            <div className="aa-line">
              <span>{title}</span>
              <Icon size={33} style={{ color: colors[i] }} />
            </div>
            <div className="aa-value">{value}</div>
            <small>{i === 0 && d.canDetails ? 'View all accounts →' : note}</small>
          </div>
        ))}
      </div>
      <div className="aa-split">
        <Trend data={d} customer={customer} open={open} />
        <section className="aa-panel aa-money">
          <div className="aa-line">
            <h3>{customer ? 'Customer payments' : 'Technician earnings'}</h3>
            <Wallet size={21} />
          </div>
          <div className="aa-value">{money(customer ? d.amount + d.extra : d.amount)}</div>
          <small>{customer ? 'Paid orders and bookings' : 'Net service credits'}</small>
          {(customer
            ? ([
                ['Product orders (' + number(d.paymentCount) + ')', d.amount],
                ['Service bookings (' + number(d.extraCount) + ')', d.extra],
              ] as const)
            : ([
                ['Service credits (' + number(d.paymentCount) + ')', d.amount],
                ['Platform fees', d.fee],
                ['Paid out (' + number(d.extraCount) + ')', d.extra],
              ] as const)
          ).map(([name, n]) => (
            <div className="aa-line aa-entry" key={name}>
              <span>{name}</span>
              <strong>{money(n)}</strong>
            </div>
          ))}
          <small>
            {customer
              ? 'Includes records marked paid with a payment date in this period.'
              : 'Fees already deducted. Payouts are separate transfers recorded in this period.'}
          </small>
        </section>
      </div>
      <Indicators data={d} />
      <div className="aa-pair">
        <Breakdown
          title={customer ? 'Product orders' : 'Job offers'}
          rows={d.status}
          caption="Current status of records created in this period"
        />
        <Breakdown
          title={customer ? 'Service bookings' : 'Technician accounts'}
          rows={d.other}
          caption={
            customer
              ? 'Current status of bookings created in this period'
              : 'All accounts by current approval and access status'
          }
        />
      </div>
      <div className="aa-pair">
        <section className="aa-panel">
          <h3>
            {customer ? 'Products sold' : d.canDetails ? 'Earnings by technician' : 'Earnings by service'}
          </h3>
          <small>
            {customer
              ? 'Paid orders · Item totals before order-level discounts and fees'
              : d.canDetails
                ? 'Net service credits and fees by recipient'
                : 'Grouped by service · Account permission required for names'}
          </small>
          <DetailList context={d} metric={customer ? 'products' : 'amount'} open={open} />
        </section>
        <section className="aa-panel">
          <h3>{customer ? 'Service demand' : d.canDetails ? 'Technician ratings' : 'Offer activity'}</h3>
          <small>
            {customer
              ? 'Bookings created in this period, grouped by service'
              : d.canDetails
                ? 'Customer reviews and average rating in this period'
                : 'Offers by current status'}
          </small>
          <DetailList
            context={d}
            metric={customer ? 'services' : d.canDetails ? 'reviews' : 'volume'}
            open={open}
          />
        </section>
      </div>
      {selected !== undefined && (
        <Accounts app={d.app} selected={selected} close={() => select(undefined)} />
      )}
      <details className="aa-panel">
        <summary>How visits are counted</summary>
        <p>
          A visit starts when the updated app launches, returns after 30 minutes away, changes accounts or
          opens on a new IST day. A guest who signs in within a visit counts once. Active accounts are
          counted once across the selected period.
        </p>
        <p>
          Only visits received from updated apps are included. Older builds and offline sessions can be
          missing. Tracking begins with the first recorded visit.
        </p>
      </details>
    </>
  )
}

export function AppAnalyticsPage() {
  const [app, setApp] = useState<App>('customer')
  const [days, setDays] = useState(7)
  const [version, refresh] = useState(0)
  const [report, setReport] = useState<Report>()
  const [failed, setFailed] = useState(false)
  const data = report?.app === app && report.days === days ? report : undefined
  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    setReport(undefined)
    apiRequest<{ data: Report }>('/admin/analytics', { query: { app, days }, signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setReport(result.data)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [app, days, version])
  return (
    <div className="aa">
      <div className="aa-line aa-tools">
        <div className="aa-tabs">
          {(['customer', 'technician'] as const).map((key) => (
            <button type="button" key={key} aria-pressed={key === app} onClick={() => setApp(key)}>
              {key === 'customer' ? <ShoppingBag size={17} /> : <BriefcaseBusiness size={17} />}
              {key === 'customer' ? 'Customer app' : 'Technician app'}
            </button>
          ))}
        </div>
        <div className="aa-line aa-range">
          <div className="aa-tabs">
            {[1, 7, 30, 90].map((n) => (
              <button type="button" key={n} aria-pressed={days === n} onClick={() => setDays(n)}>
                {n === 1 ? 'Today' : n + ' days'}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="aa-refresh"
            aria-label="Refresh analytics"
            title="Refresh analytics"
            onClick={() => refresh((v) => v + 1)}
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>
      {failed ? (
        <div role="alert" className="aa-panel aa-line">
          Could not load analytics.
          <button type="button" className="btn btn-primary" onClick={() => refresh((v) => v + 1)}>
            Retry
          </button>
        </div>
      ) : data ? (
        <>
          <small>
            {dayText(data.daily[0].day)} – {dayText(data.asOf)} · Updated{' '}
            {new Date(data.asOf).toLocaleTimeString('en-IN', {
              timeZone: 'Asia/Kolkata',
              hour: 'numeric',
              minute: '2-digit',
            })}{' '}
            IST ·{' '}
            {data.since
              ? 'Visits recorded from ' + dayText(data.since)
              : 'Waiting for updated apps to report visits'}
          </small>
          <Dashboard data={data} />
        </>
      ) : (
        <div role="status" className="aa-panel aa-empty">
          Loading analytics…
        </div>
      )}
    </div>
  )
}
