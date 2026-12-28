import { useAdmin } from '../adminContext'
import { useEffect, useMemo, useState } from 'react'
import { Truck } from 'lucide-react'
import { ChargeFormModal, ChargeTable } from '../components/charges/ChargeFormModal'
import { AdminSelect } from '../components/ui/AdminSelect'
import { Drawer } from '../components/ui/Drawer'
import {
  createAdditionalCharge,
  deleteAdditionalCharge,
  fetchAdditionalCharges,
  updateAdditionalCharge,
} from '../api/additionalCharges'
import {
  fetchDeliveryCharges,
  updateDeliveryCharges,
  type DeliveryChargeConfig,
} from '../api/shopOrders'
import { fetchServiceCategories } from '../api/serviceCategories'
import { showToast } from '../components/Toast'
import type { AdditionalCharge, AdditionalChargeInput, ServiceCategory } from '../types'

export function AdditionalChargesPage() {
  const { can } = useAdmin()
  const [productCharges, setProductCharges] = useState<AdditionalCharge[]>([])
  const [serviceCharges, setServiceCharges] = useState<AdditionalCharge[]>([])
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [loadingServices, setLoadingServices] = useState(true)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [editing, setEditing] = useState<{
    scope: 'product' | 'service'
    charge?: AdditionalCharge | null
  } | null>(null)
  const [deliveryOpen, setDeliveryOpen] = useState(false)
  const [deliveryLoading, setDeliveryLoading] = useState(false)
  const [deliverySaving, setDeliverySaving] = useState(false)
  const [deliveryForm, setDeliveryForm] = useState<DeliveryChargeConfig>({
    firstOrderFreeEnabled: false,
    freeDeliveryThreshold: 0,
    standardDeliveryCharge: 0,
    currency: 'INR',
  })

  async function loadProducts() {
    setLoadingProducts(true)
    try {
      const result = await fetchAdditionalCharges('product')
      setProductCharges(result.data.items)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load product charges', 'error')
    } finally {
      setLoadingProducts(false)
    }
  }

  async function loadServices() {
    setLoadingServices(true)
    try {
      const result = await fetchAdditionalCharges('service')
      setServiceCharges(result.data.items)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load service charges', 'error')
    } finally {
      setLoadingServices(false)
    }
  }

  async function openDeliveryDrawer() {
    setDeliveryOpen(true)
    setDeliveryLoading(true)
    try {
      const res = await fetchDeliveryCharges()
      setDeliveryForm(res.data)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load delivery charges', 'error')
    } finally {
      setDeliveryLoading(false)
    }
  }

  async function saveDelivery() {
    setDeliverySaving(true)
    try {
      const res = await updateDeliveryCharges({
        firstOrderFreeEnabled: Boolean(deliveryForm.firstOrderFreeEnabled),
        freeDeliveryThreshold: Number(deliveryForm.freeDeliveryThreshold) || 0,
        standardDeliveryCharge: Number(deliveryForm.standardDeliveryCharge) || 0,
      })
      setDeliveryForm(res.data)
      showToast('Delivery charges saved')
      setDeliveryOpen(false)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save delivery charges', 'error')
    } finally {
      setDeliverySaving(false)
    }
  }

  useEffect(() => {
    void loadProducts()
    void loadServices()
    void fetchServiceCategories()
      .then((result) => setCategories(result.data.items))
      .catch(() => setCategories([]))
  }, [])

  const filteredServices = useMemo(() => {
    if (categoryFilter === 'all') return serviceCharges
    return serviceCharges.filter(
      (item) => item.appliesToAllCategories || item.categoryIds.includes(categoryFilter),
    )
  }, [serviceCharges, categoryFilter])

  async function save(payload: AdditionalChargeInput) {
    if (editing?.charge?.id) {
      await updateAdditionalCharge(editing.charge.id, payload)
      showToast('Charge updated')
    } else {
      await createAdditionalCharge(payload)
      showToast('Charge added')
    }
    setEditing(null)
    if (payload.scope === 'service') await loadServices()
    else await loadProducts()
  }

  async function remove(scope: 'product' | 'service', item: AdditionalCharge) {
    if (!window.confirm(`Delete “${item.name}”?`)) return
    try {
      await deleteAdditionalCharge(item.id)
      showToast('Charge deleted')
      if (scope === 'service') await loadServices()
      else await loadProducts()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete charge', 'error')
    }
  }

  return (
    <div className="charges-page">
      {can('additional-charges.delivery') && <div className="charge-toolbar">
        <button className="btn btn-primary" type="button" onClick={() => void openDeliveryDrawer()}>
          <Truck size={16} /> Manage delivery charges
        </button>
      </div>}

      <ChargeTable
        title="Product charges"
        hint="Apply fees to product orders within a cart value range."
        items={productCharges}
        loading={loadingProducts}
        onAdd={() => setEditing({ scope: 'product' })}
        onEdit={(charge) => setEditing({ scope: 'product', charge })}
        onDelete={(item) => void remove('product', item)}
      />
      <ChargeTable
        title="Service charges"
        hint="Customers see these fees when reviewing the provider note. Choose whether to show each fee in partner earnings."
        items={filteredServices}
        loading={loadingServices}
        showCategory
        showPartner
        filterSlot={
          <label className="field charge-filter-field">
            <span>Filter by category</span>
            <AdminSelect
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: 'all', label: 'All' },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </label>
        }
        onAdd={() => setEditing({ scope: 'service' })}
        onEdit={(charge) => setEditing({ scope: 'service', charge })}
        onDelete={(item) => void remove('service', item)}
      />
      {editing ? (
        <ChargeFormModal
          scope={editing.scope}
          charge={editing.charge}
          categories={categories}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      ) : null}

      <Drawer
        open={deliveryOpen}
        onClose={() => setDeliveryOpen(false)}
        title="Manage Delivery Charges"
        subtitle="Applied at e-commerce checkout (authoritative server rules)"
        width={480}
        loading={deliveryLoading}
        footer={
          <div className="drawer-actions">
            <button className="btn btn-ghost" type="button" onClick={() => setDeliveryOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              type="button"
              disabled={deliverySaving}
              onClick={() => void saveDelivery()}
            >
              {deliverySaving ? 'Saving…' : 'Save'}
            </button>
          </div>
        }
      >
        <div className="drawer-stack">
          <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="checkbox"
              checked={Boolean(deliveryForm.firstOrderFreeEnabled)}
              onChange={(e) =>
                setDeliveryForm((prev) => ({
                  ...prev,
                  firstOrderFreeEnabled: e.target.checked,
                }))
              }
            />
            <span>First order free delivery</span>
          </label>
          <p className="muted" style={{ marginTop: -8, fontSize: 13 }}>
            When enabled, a customer’s first successfully paid shop order has ₹0 delivery. Later
            orders use the threshold / standard charge.
          </p>
          <label className="field">
            <span>Free delivery threshold (₹)</span>
            <input
              type="number"
              min={0}
              step={1}
              value={deliveryForm.freeDeliveryThreshold}
              onChange={(e) =>
                setDeliveryForm((prev) => ({
                  ...prev,
                  freeDeliveryThreshold: Number(e.target.value) || 0,
                }))
              }
            />
          </label>
          <label className="field">
            <span>Standard delivery charge (₹)</span>
            <input
              type="number"
              min={0}
              step={1}
              value={deliveryForm.standardDeliveryCharge}
              onChange={(e) =>
                setDeliveryForm((prev) => ({
                  ...prev,
                  standardDeliveryCharge: Number(e.target.value) || 0,
                }))
              }
            />
          </label>
        </div>
      </Drawer>
    </div>
  )
}
