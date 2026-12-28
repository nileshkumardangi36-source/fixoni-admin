import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search, Users } from 'lucide-react'
import { fetchAdminTechnician, fetchAdminTechnicians, fetchPartnerCapabilityCatalog, type PartnerCatalogService, type PartnerFilters } from '../api/technicians'
import { AddTechnicianWizardModal } from '../components/technicians/AddTechnicianWizardModal'
import { TechnicianDetailModal } from '../components/technicians/TechnicianDetailModal'
import { PartnerAvatar } from '../components/technicians/PartnerAvatar'
import { statusBadgeClass } from '../components/technicians/TechnicianDecisionModal'
import { AdminSelect } from '../components/ui/AdminSelect'
import type { TechnicianPartner } from '../types'

const defaults: PartnerFilters = { search: '', status: '', serviceId: '', capabilityId: '', capabilityStatus: '', page: 1, limit: 25 }
const statuses = ['approved', 'pending', 'rejected'] as const
const human = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function TechniciansPage() {
  const { can } = useAdmin()
  const [items, setItems] = useState<TechnicianPartner[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [catalogError, setCatalogError] = useState('')
  const [catalog, setCatalog] = useState<PartnerCatalogService[]>([])
  const [filters, setFilters] = useState<PartnerFilters>(defaults)
  const [search, setSearch] = useState('')
  const [total, setTotal] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const request = useRef(0)
  const page = filters.page || 1
  const pages = Math.max(1, Math.ceil(total / 25))
  const active = Boolean(search || filters.status || filters.serviceId || filters.capabilityId || filters.capabilityStatus)
  const skills = catalog.find((service) => service.id === filters.serviceId)?.capabilities.filter((item) => item.kind === 'SUB_SERVICE') || []

  useEffect(() => {
    let cancelled = false
    setCatalogError('')
    fetchPartnerCapabilityCatalog().then((result) => { if (!cancelled) setCatalog(result.data.services) })
      .catch(() => { if (!cancelled) setCatalogError('Service filters unavailable. Refresh to retry.') })
    return () => { cancelled = true }
  }, [refresh])
  useEffect(() => {
    const timer = window.setTimeout(() => setFilters((current) => current.search === search ? current : { ...current, search, page: 1 }), 300)
    return () => window.clearTimeout(timer)
  }, [search])
  useEffect(() => {
    const sequence = ++request.current
    setLoading(true)
    setError('')
    fetchAdminTechnicians(filters).then(({ data }) => {
      if (sequence !== request.current) return
      const lastPage = Math.max(1, Math.ceil(data.total / 25))
      if (page > lastPage) { setFilters((current) => ({ ...current, page: lastPage })); return }
      setItems(data.items)
      setTotal(data.total)
    }).catch((caught) => {
      if (sequence === request.current) setError(caught instanceof Error ? caught.message : 'Unable to load service partners.')
    }).finally(() => { if (sequence === request.current) setLoading(false) })
    return () => { request.current++ }
  }, [filters, refresh, page])
  const loadDetail = useCallback(async (id: string) => (await fetchAdminTechnician(id)).data, [])
  function change(next: Partial<PartnerFilters>) { request.current++; setFilters((current) => ({ ...current, ...next, page: 1 })) }
  function clear() { request.current++; setSearch(''); setFilters({ ...defaults }) }

  return <section className="panel partner-panel">
    <div className="panel-header"><div><h2>Service Partners</h2><p className="muted-note">Applications from the Service Partner app and admin-created partners.</p></div>
      <button className="btn btn-primary" type="button" hidden={!can('technicians.create')} onClick={() => setWizardOpen(true)}><Plus size={16} /> Add service partner</button></div>
    <div className="partner-filters">
      <label className="field partner-search"><span>Search partners</span><div><Search size={17} /><input aria-label="Search partners" placeholder="Name, partner ID or phone" value={search} maxLength={120} onChange={(event) => setSearch(event.target.value)} /></div></label>
      <label className="field"><span>Account status</span><AdminSelect aria-label="Account status" value={filters.status || ''} onChange={(status) => change({ status: status as PartnerFilters['status'] })} options={[{ value: '', label: 'All account statuses' }, ...[...statuses, 'blocked'].map((value) => ({ value, label: human(value) }))]} /></label>
      <label className="field"><span>Service</span><AdminSelect aria-label="Filter by service" value={filters.serviceId || ''} onChange={(serviceId) => change({ serviceId, capabilityId: '' })} options={[{ value: '', label: 'All services' }, ...catalog.map((item) => ({ value: item.id, label: item.name }))]} /></label>
      <label className="field"><span>Skill</span><AdminSelect aria-label="Filter by skill" disabled={!filters.serviceId || !skills.length} value={filters.capabilityId || ''} onChange={(capabilityId) => change({ capabilityId })} options={[{ value: '', label: !filters.serviceId ? 'Choose a service first' : !skills.length ? 'Main capability only' : 'All skills' }, ...skills.map((item) => ({ value: item.id, label: item.label }))]} /></label>
      <label className="field"><span>Capability status</span><AdminSelect aria-label="Capability status" value={filters.capabilityStatus || ''} onChange={(capabilityStatus) => change({ capabilityStatus: capabilityStatus as PartnerFilters['capabilityStatus'] })} options={[{ value: '', label: 'All capability statuses' }, ...statuses.map((value) => ({ value, label: human(value) }))]} /></label>
      <button type="button" className="btn btn-ghost" onClick={() => setRefresh((value) => value + 1)} disabled={loading}><RefreshCw size={16} /> Refresh</button>
    </div>
    {catalogError && <p className="form-error" role="alert">{catalogError}</p>}
    <div className="partner-result-bar"><span className="muted-note" aria-live="polite">{loading ? 'Finding partners…' : `${total} ${total === 1 ? 'partner' : 'partners'}${active ? ' matching your filters' : ''}`}</span>{active && <button className="btn btn-ghost btn-sm" onClick={clear}>Clear filters</button>}</div>
    {error ? <div className="empty-state" role="alert"><h3>Unable to load service partners</h3><p>{error}</p><button className="btn btn-ghost" onClick={() => setRefresh((value) => value + 1)}>Retry</button></div> : !loading && !items.length ? <div className="empty-state"><Users size={32} /><h3>{active ? 'No service partners found' : 'No service partners yet'}</h3><p className="muted-note">{active ? 'No providers match the selected search, service and skill filters.' : 'New applications and admin-created partners will appear here.'}</p>{active && <button className="btn btn-ghost" onClick={clear}>Clear filters</button>}</div> :
      <div className="partner-table-wrap" aria-busy={loading}><table className="partner-table"><thead><tr><th>Partner</th><th>Phone</th><th>Services &amp; skills</th><th className="partner-source">Source</th><th>Account status</th><th>View</th></tr></thead><tbody>
        {loading ? Array.from({ length: 5 }, (_, i) => <tr key={i} className="partner-skeleton"><td colSpan={6}><span /></td></tr>) : items.map((tech) => {
          const groups = tech.capabilityGroups || []
          const capabilities = groups.flatMap((group) => group.capabilities)
          return <tr key={tech.id} className="tech-row-clickable" onClick={() => setSelectedId(tech.id)}>
            <td><div className="partner-identity"><PartnerAvatar name={tech.name} url={tech.profileImageUrl} /><div><strong>{tech.name}</strong><small>{tech.technicianId}</small></div></div></td>
            <td className="partner-phone">{tech.phone}</td>
            <td><div className="partner-service-summary">{groups.slice(0, 2).map((group) => <span key={group.serviceId}>{group.name}</span>)}{groups.length > 2 && <small>+{groups.length - 2} more services</small>}{!groups.length && <small>No services selected</small>}<small>{capabilities.filter((item) => item.status === 'approved').length} approved · {capabilities.filter((item) => item.status === 'pending').length} pending skills</small></div></td>
            <td className="partner-source"><span className="badge accent">{tech.source === 'app' ? 'Provider app' : 'Admin'}</span></td>
            <td><div className="tech-detail-badges"><span className={`badge ${statusBadgeClass(tech.status)}`}>{human(tech.status)}</span>{tech.isBlocked && <span className="badge danger">Blocked</span>}{tech.deletionRequest?.status === 'pending' && <span className="badge warning">Delete requested</span>}</div></td>
            <td><button className="icon-btn" aria-label={`View ${tech.name}`} onClick={(event) => { event.stopPropagation(); setSelectedId(tech.id) }}><ChevronRight size={18} /></button></td>
          </tr>
        })}
      </tbody></table></div>}
    {!error && total > 0 && <div className="partner-pagination"><span className="muted-note">Page {page} of {pages} · 25 per page</span><div><button className="btn btn-ghost btn-sm" disabled={loading || page <= 1} onClick={() => setFilters((current) => ({ ...current, page: page - 1 }))}><ChevronLeft size={16} /> Previous</button><button className="btn btn-ghost btn-sm" disabled={loading || page >= pages} onClick={() => setFilters((current) => ({ ...current, page: page + 1 }))}>Next <ChevronRight size={16} /></button></div></div>}
    {wizardOpen && <AddTechnicianWizardModal onClose={() => setWizardOpen(false)} onCreated={() => { clear(); setRefresh((value) => value + 1) }} />}
    {selectedId && <TechnicianDetailModal key={selectedId} technicianId={selectedId} initial={items.find((item) => item.id === selectedId)} loadDetail={loadDetail} onClose={() => setSelectedId(null)} onChanged={() => setRefresh((value) => value + 1)} onDeleted={() => { setSelectedId(null); setRefresh((value) => value + 1) }} />}
  </section>
}
