import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import {
  fetchAdminDeliveryPartner,
  fetchAdminDeliveryPartners,
} from '../api/deliveryPartners'
import { AddDeliveryPartnerWizardModal } from '../components/delivery-partners/AddDeliveryPartnerWizardModal'
import { DeliveryPartnerDetailModal } from '../components/delivery-partners/DeliveryPartnerDetailModal'
import { statusBadgeClass } from '../components/delivery-partners/DeliveryPartnerDecisionModal'
import { showToast } from '../components/Toast'
import { AdminSelect } from '../components/ui/AdminSelect'
import type { DeliveryPartner, TechnicianStatus } from '../types'

export function DeliveryPartnersPage() {
  const { can } = useAdmin()
  const [items, setItems] = useState<DeliveryPartner[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<TechnicianStatus | ''>('')
  const [wizardOpen, setWizardOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchAdminDeliveryPartners(statusFilter)
      setItems(result.data.items)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load delivery partners'
      setError(message)
      showToast(message, 'error')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    void load()
  }, [load])

  const loadDetail = useCallback(async (id: string) => {
    const result = await fetchAdminDeliveryPartner(id)
    return result.data
  }, [])

  function upsert(partner: DeliveryPartner) {
    setItems((prev) => {
      const idx = prev.findIndex((t) => t.id === partner.id)
      if (idx === -1) return [partner, ...prev]
      const next = [...prev]
      next[idx] = { ...next[idx], ...partner }
      return next
    })
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Delivery partners</h2>
          <p className="muted-note">Applications from the Delivery Partner app and admin-created partners.</p>
        </div>
        <button className="btn btn-primary" type="button" hidden={!can('delivery-partners.create')} onClick={() => setWizardOpen(true)}>
          <Plus size={16} /> Add delivery partner
        </button>
      </div>

      <div className="tech-toolbar">
        <label className="field tech-filter-field">
          <span>Status</span>
          <AdminSelect
            aria-label="Delivery partner status filter"
            value={statusFilter}
            onChange={(next) => setStatusFilter(next as TechnicianStatus | '')}
            options={[
              { value: '', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
            ]}
          />
        </label>
        <button type="button" className="btn btn-ghost" onClick={() => void load()} disabled={loading}>
          Refresh
        </button>
      </div>

      {error ? <div className="form-error">{error}</div> : null}

      {loading ? (
        <p className="muted-note">Loading delivery partners…</p>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <p>No delivery partner applications yet.</p>
          <button className="btn btn-primary" type="button" hidden={!can('delivery-partners.create')} onClick={() => setWizardOpen(true)}>
            <Plus size={16} /> Add delivery partner
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Partner ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Vehicle</th>
                <th>Source</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((partner) => (
                <tr
                  key={partner.id}
                  className="tech-row-clickable"
                  onClick={() => setSelectedId(partner.id)}
                >
                  <td>{partner.deliveryPartnerId}</td>
                  <td>{partner.name}</td>
                  <td>{partner.phone}</td>
                  <td>
                    {partner.vehicleType
                      ? `${partner.vehicleType} · ${partner.vehicleNumber || '—'}`
                      : '—'}
                  </td>
                  <td>
                    <span className="badge accent">{partner.source}</span>
                  </td>
                  <td>
                    <span className={`badge ${statusBadgeClass(partner.status)}`}>{partner.status}</span>
                    {partner.isBlocked ? (
                      <>
                        {' '}
                        <span className="badge danger">blocked</span>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {wizardOpen ? (
        <AddDeliveryPartnerWizardModal
          onClose={() => setWizardOpen(false)}
          onCreated={(partner) => {
            setStatusFilter('')
            upsert(partner)
          }}
        />
      ) : null}

      {selectedId ? (
        <DeliveryPartnerDetailModal
          partnerId={selectedId}
          initial={items.find((t) => t.id === selectedId) || null}
          loadDetail={loadDetail}
          onClose={() => setSelectedId(null)}
          onChanged={(partner) => {
            upsert(partner)
            void load()
          }}
        />
      ) : null}
    </section>
  )
}
