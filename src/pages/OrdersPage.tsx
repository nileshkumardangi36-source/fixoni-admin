import { RecordFilters } from '../components/ui/RecordFilters'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAdmin } from '../adminContext'
import { ChevronRight, CreditCard, MapPin, Package, Truck, UserRound } from 'lucide-react'
import {
  fetchAdminShopOrder,
  fetchAdminShopOrders,
  fetchShopOrderProductsFilter,
  updateShopOrderTracking,
  type ProductFilterOption,
  type ShopOrder,
  type ShopOrderItem,
} from '../api/shopOrders'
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(v)
}

function toDatetimeLocalValue(iso?: string | null) {
  const d = iso ? new Date(iso) : new Date()
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function addressLine(addr?: Record<string, unknown> | null) {
  if (!addr) return '—'
  return [
    addr.line1,
    addr.line2,
    addr.landmark,
    addr.city,
    addr.district,
    addr.state,
    addr.pincode,
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .join(', ')
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All statuses' },
  { value: 'ORDERED', label: 'Ordered' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const PAYMENT_FILTERS = [
  { value: 'all', label: 'Paid (default)' },
  { value: 'PAID', label: 'Paid' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'EXPIRED', label: 'Expired' },
]

const NEXT_TRACKING: Record<string, { value: string; label: string } | null> = {
  ORDERED: { value: 'SHIPPED', label: 'Mark Shipped' },
  SHIPPED: { value: 'OUT_FOR_DELIVERY', label: 'Mark Out for Delivery' },
  OUT_FOR_DELIVERY: { value: 'DELIVERED', label: 'Mark Delivered' },
  DELIVERED: null,
}

function statusVariant(label: string): 'warning' | 'success' | 'neutral' | 'danger' {
  const s = label.toLowerCase()
  if (s === 'delivered') return 'success'
  if (s.includes('cancel') || s.includes('fail') || s.includes('expir')) return 'danger'
  if (s.includes('ship') || s.includes('out')) return 'warning'
  return 'neutral'
}

export function OrdersPage() {
  const { can } = useAdmin()
  const [items, setItems] = useState<ShopOrder[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('all')
  const [paymentStatus, setPaymentStatus] = useState('all')
  const [productId, setProductId] = useState('')
  const [productOptions, setProductOptions] = useState<ProductFilterOption[]>([])
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<ShopOrder | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [productLine, setProductLine] = useState<ShopOrderItem | null>(null)
  const [trackingAt, setTrackingAt] = useState(toDatetimeLocalValue())
  const [savingTracking, setSavingTracking] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q.trim()), 350)
    return () => window.clearTimeout(t)
  }, [q])

  useEffect(() => {
    void fetchShopOrderProductsFilter()
      .then((res) => setProductOptions(res.data.items || []))
      .catch(() => setProductOptions([]))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminShopOrders({
        q: debouncedQ,
        status,
        paymentStatus,
        productId,
        from,
        to,
        page: 1,
        limit: 50,
      })
      setItems(res.data.items || [])
      setTotal(res.data.total || 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [debouncedQ, status, paymentStatus, productId, from, to])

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
    void fetchAdminShopOrder(selectedId)
      .then((res) => {
        if (!cancelled) {
          setDetail(res.data)
          setTrackingAt(toDatetimeLocalValue())
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : 'Could not load order', 'error')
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

  const nextStep = useMemo(() => {
    if (!detail) return null
    return NEXT_TRACKING[detail.status] || null
  }, [detail])

  async function applyTracking() {
    if (!detail || !nextStep) return
    setSavingTracking(true)
    try {
      const at = trackingAt ? new Date(trackingAt).toISOString() : undefined
      const res = await updateShopOrderTracking(detail.id, {
        status: nextStep.value,
        at,
      })
      setDetail(res.data)
      showToast(`Updated to ${res.data.statusLabel}`)
      void load()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update tracking', 'error')
    } finally {
      setSavingTracking(false)
    }
  }

  return (
    <section className="panel orders-panel">
      <div className="panel-header">
        <div>
          <h2>Orders</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {total} order{total === 1 ? '' : 's'}
          </p>
        </div>
      </div>

        <RecordFilters query={q} setQuery={setQ} placeholder="Order ID, customer or product"
          from={from} to={to} setFrom={setFrom} setTo={setTo}
          filters={[
            { label: 'Status', value: status, change: setStatus, options: STATUS_FILTERS },
            { label: 'Payment', value: paymentStatus, change: setPaymentStatus, options: PAYMENT_FILTERS },
            { label: 'Product', value: productId || 'all', change: v => setProductId(v === 'all' ? '' : v),
              options: [{ value: 'all', label: 'All products' }, ...productOptions.map(p => ({ value: p.id, label: p.name }))] },
          ]}
        />

      {loading ? (
        <LoadingSkeleton lines={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Package size={28} />}
          title="No orders"
          description="Paid shop orders will appear here."
        />
      ) : (
        <div className="records-wrap">
          <table className="record-table order-list">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((order) => (
                <tr
                  key={order.id}
                  tabIndex={0}
                  onKeyDown={event => { if (event.key === 'Enter') setSelectedId(order.id) }}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedId(order.id)}
                >
                  <td data-label="Order">
                    <strong>{order.orderNumber}</strong>
                  </td>
                  <td data-label="Customer">
                    {order.customer?.name || '—'}
                    <div className="muted" style={{ fontSize: 12 }}>
                      {order.customer?.phone || order.contactPhone || ''}
                    </div>
                  </td>
                  <td data-label="Items">{order.itemCount}</td>
                  <td data-label="Total">{formatInr(order.pricing?.total)}</td>
                  <td data-label="Payment">
                    <StatusBadge
                      status={order.payment?.statusLabel || order.payment?.status || '—'}
                      variant={
                        String(order.payment?.status || '').toUpperCase() === 'PAID'
                          ? 'success'
                          : 'warning'
                      }
                    />
                  </td>
                  <td data-label="Date">{formatWhen(order.orderedAt || order.createdAt)}</td>
                  <td data-label="Status">
                    <StatusBadge
                      status={order.statusLabel || order.status}
                      variant={statusVariant(order.statusLabel || order.status)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={!!selectedId}
        onClose={() => {
          setSelectedId(null)
          setProductLine(null)
        }}
        title={detail?.orderNumber || 'Order'}
        subtitle={detail ? detail.statusLabel : undefined}
        className="order-details"
        width={560}
        loading={detailLoading}
      >
        {detail ? (
          <div className="drawer-stack">
            <section>
              <h4><Package size={17}/>Products</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {detail.items.map((line) => (
                  <button
                    key={line.id || `${line.productId}-${line.variantName}`}
                    type="button"
                    className="order-item"
                    onClick={() => setProductLine(line)}
                  >
                    {line.productImage ? (
                      <img
                        src={line.productImage}
                        alt=""
                        width={40}
                        height={40}
                        style={{ borderRadius: 8, objectFit: 'cover' }}
                      />
                    ) : (
                      <Package size={20} />
                    )}
                    <span>
                      <strong>{line.productTitle}</strong>
                      <small>Qty {line.quantity} × {formatInr(line.unitPrice)}</small>
                    </span>
                    <strong>{formatInr(line.lineTotal)}</strong>
                    <ChevronRight size={16}/>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h4><UserRound size={17}/>Customer</h4>
              <ul className="kv-list">
                <li><span>Name</span><strong>{detail.customer?.name || '—'}</strong></li>
                <li><span>Phone</span><strong>{detail.customer?.phone || detail.contactPhone || '—'}</strong></li>
                {detail.customer?.email && <li><span>Email</span><strong>{detail.customer.email}</strong></li>}
              </ul>
            </section>

            <section>
              <h4><MapPin size={17}/>Delivery address</h4>
              <p>{addressLine(detail.deliveryAddress)}</p>
            </section>

            <section>
              <h4><CreditCard size={17}/>Pricing & payment</h4>
              <ul className="kv-list">
                <li>
                  <span>Subtotal</span>
                  <strong>{formatInr(detail.pricing.subtotal)}</strong>
                </li>
                {detail.pricing.discount > 0 ? (
                  <li>
                    <span>Discount</span>
                    <strong>-{formatInr(detail.pricing.discount)}</strong>
                  </li>
                ) : null}
                {detail.pricing.additionalCharges > 0 ? (
                  <li>
                    <span>Additional charges</span>
                    <strong>{formatInr(detail.pricing.additionalCharges)}</strong>
                  </li>
                ) : null}
                <li>
                  <span>Delivery</span>
                  <strong>
                    {detail.pricing.deliveryCharge <= 0
                      ? 'FREE'
                      : formatInr(detail.pricing.deliveryCharge)}
                  </strong>
                </li>
                {detail.pricing.tax > 0 && <li><span>Tax</span><strong>{formatInr(detail.pricing.tax)}</strong></li>}
                <li className="order-total">
                  <span>Total</span>
                  <strong>{formatInr(detail.pricing.total)}</strong>
                </li>
                <li>
                  <span>Payment</span>
                  <StatusBadge status={detail.payment.statusLabel || detail.payment.status} variant={detail.payment.status === 'PAID' ? 'success' : 'warning'} />
                </li>
                {detail.payment.paymentId ? (
                  <li>
                    <span>Payment ID</span>
                    <strong style={{ fontSize: 12 }}>{detail.payment.paymentId}</strong>
                  </li>
                ) : null}
              </ul>
            </section>

            <section>
              <h4><Truck size={17}/>Tracking</h4>
              <ol className="order-timeline">
                {(detail.timeline || []).map((step) => (
                  <li key={`${step.status}-${step.at || ''}`} className={step.status === detail.status ? 'current' : step.at ? 'done' : ''} aria-current={step.status === detail.status ? 'step' : undefined}>
                    <strong>{step.statusLabel}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {step.at ? formatWhen(step.at) : 'Pending'}
                    </div>
                  </li>
                ))}
              </ol>
              {nextStep && can('orders.tracking') ? (
                <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                  <label className="field">
                    <span>Timestamp for {nextStep.label}</span>
                    <input
                      type="datetime-local"
                      value={trackingAt}
                      onChange={(e) => setTrackingAt(e.target.value)}
                    />
                  </label>
                  <button
                    className="btn btn-primary"
                    type="button"
                    disabled={savingTracking}
                    onClick={() => void applyTracking()}
                  >
                    {savingTracking ? 'Saving…' : nextStep.label}
                  </button>
                </div>
              ) : null}
            </section>
          </div>
        ) : null}
      </Drawer>

      <Drawer
        open={!!productLine}
        onClose={() => setProductLine(null)}
        title={productLine?.productTitle || 'Product'}
        subtitle="Order line snapshot"
        className="order-details order-line"
        width={420}
        side="left"
        nested
      >
        {productLine ? (
          <div className="drawer-stack">
            {productLine.productImage || productLine.variantImage ? (
              <img
                src={productLine.variantImage || productLine.productImage}
                alt=""
                style={{ width: '100%', borderRadius: 12, maxHeight: 220, objectFit: 'cover' }}
              />
            ) : null}
            <p>{productLine.productDescription || 'No description snapshot.'}</p>
            {productLine.variantName ? (
              <p>
                <strong>Variant:</strong> {productLine.variantName}
              </p>
            ) : null}
            <ul className="kv-list">
              <li>
                <span>Unit price</span>
                <strong>{formatInr(productLine.unitPrice)}</strong>
              </li>
              <li>
                <span>Quantity</span>
                <strong>{productLine.quantity}</strong>
              </li>
              <li>
                <span>Line total</span>
                <strong>{formatInr(productLine.lineTotal)}</strong>
              </li>
            </ul>
          </div>
        ) : null}
      </Drawer>
    </section>
  )
}
