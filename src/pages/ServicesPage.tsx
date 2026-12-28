import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Eye, LayoutTemplate, Pencil, Plus, Search, Wrench } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { deleteAdminService, fetchAdminServices, updateAdminService } from '../api/services'
import { createStudioDraft, fetchStudioLibrary } from '../api/serviceStudio'
import { fetchServiceCategories } from '../api/serviceCategories'
import { ServiceSliderModal } from '../components/services/ServiceSliderModal'
import { ServiceCategoriesManageModal } from '../components/services/ServiceCategoriesManageModal'
import { ServiceCreateChoiceModal } from '../components/services/ServiceCreateChoiceModal'
import { ServiceFormModal } from '../components/services/ServiceFormModal'
import { ServiceOverviewDrawer } from '../components/services/ServiceOverviewDrawer'
import { showToast } from '../components/Toast'
import { EmptyState, ErrorState } from '../components/ui/FormComponents'
import { FULFILLMENT_LABELS } from '../utils/displayAdapters'
import { VIEW_SERVICE_CATEGORIES_EVENT } from '../layouts/AdminLayout'
import type { ServiceCategory, ServiceStudioLibraryItem, TechnicianService, TechnicianServiceInput } from '../types'

type StatusFilter = 'all' | 'legacy' | 'draft' | 'published' | 'archived'

function plainText(html: string) {
  const text = document.createElement('textarea')
  text.innerHTML = html.replace(/<[^>]+>/g, ' ').replaceAll('<', '&lt;')
  return text.value.replace(/\s+/g, ' ').trim().replace(/^description\s*[:–-]?\s+/i, '')
}

function fulfillmentLabel(service: TechnicianService) {
  return FULFILLMENT_LABELS[service.fulfillmentType || 'HOME_VISIT']?.label || 'Custom fulfillment'
}

function studioStatus(service: TechnicianService, studio?: ServiceStudioLibraryItem) {
  if (!studio) return 'legacy' as const
  if (!service.isActive && studio.publishedVersionNumber && studio.customerExperienceRuntime !== 'STUDIO_V1') return 'archived' as const
  if (!studio.publishedVersionNumber || studio.hasUnpublishedChanges) return 'draft' as const
  return 'published' as const
}

function formattedDate(value?: string) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

export function ServicesPage() {
  const { can } = useAdmin()
  const navigate = useNavigate()
  const [items, setItems] = useState<TechnicianService[]>([])
  const [studioItems, setStudioItems] = useState<ServiceStudioLibraryItem[]>([])
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<TechnicianService | null>(null)
  const [overview, setOverview] = useState<TechnicianService | null>(null)
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false)
  const [sliderOpen, setSliderOpen] = useState(()=>new URLSearchParams(location.search).get('slider')==='1')
  const [createOpen, setCreateOpen] = useState(false)
  const [templatesFirst, setTemplatesFirst] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [servicesResult, categoriesResult, studioResult] = await Promise.allSettled([
        fetchAdminServices(), fetchServiceCategories(), fetchStudioLibrary(),
      ])
      if (servicesResult.status === 'rejected') throw servicesResult.reason
      setItems(servicesResult.value.data.items)
      if (categoriesResult.status === 'fulfilled') setCategories(categoriesResult.value.data.items)
      if (studioResult.status === 'fulfilled') setStudioItems(studioResult.value.data.items)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Failed to load services'
      setError(message)
      showToast(message, 'error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    function onViewServiceCategories() { setCategoriesModalOpen(true) }
    window.addEventListener(VIEW_SERVICE_CATEGORIES_EVENT, onViewServiceCategories)
    return () => window.removeEventListener(VIEW_SERVICE_CATEGORIES_EVENT, onViewServiceCategories)
  }, [])

  const studioByService = useMemo(() => new Map(studioItems.map((item) => [item.serviceId, item])), [studioItems])
  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase()
    return items.filter((service) => {
      const studio = studioByService.get(service.id)
      const name = studio?.draftName || service.name
      const categoryName = service.category?.name || service.categoryName || ''
      return (!term || `${name} ${categoryName}`.toLowerCase().includes(term)) &&
        (categoryFilter === 'all' || service.category?.id === categoryFilter) &&
        (statusFilter === 'all' || studioStatus(service, studio) === statusFilter)
    })
  }, [categoryFilter, items, search, statusFilter, studioByService])

  async function handleUpdate(id: string, payload: TechnicianServiceInput) {
    const result = await updateAdminService(id, payload)
    return result.data
  }
  async function handleDelete(id: string) { await deleteAdminService(id) }
  function handleSaved(service: TechnicianService) { setItems((previous) => previous.map((item) => item.id === service.id ? service : item)) }
  function handleDeleted(id: string) { setItems((previous) => previous.filter((item) => item.id !== id)) }

  async function handleCreateDraft(service: TechnicianService) {
    try {
      const result = await createStudioDraft(service.id)
      setStudioItems((previous) => [...previous.filter((item) => item.serviceId !== service.id), {
        serviceId: service.id,
        blueprintId: result.data.id,
        draftVersionNumber: result.data.versionNumber,
        publishedVersionNumber: result.data.publishedVersionNumber,
        hasUnpublishedChanges: result.data.hasUnpublishedChanges,
        draftName: result.data.sections.basics.name,
        bookingMode: result.data.sections.basics.bookingMode,
        categoryCount: result.data.sections.offerings.categories.length,
        subServiceCount: result.data.sections.offerings.categories.reduce((sum, category) => sum + category.subServices.length, 0),
        updatedAt: result.data.updatedAt,
      }])
      setOverview(null)
      navigate(`/services/${service.id}/studio`)
    } catch (caught) {
      showToast(caught instanceof Error ? caught.message : 'Could not create Studio draft', 'error')
    }
  }

  return (
    <section className="panel services-library">
      <div className="panel-header services-library-header">
        <div><h2>Services</h2><p className="muted-note">Manage every service available on Fixoni.</p></div>
        <div className="services-library-actions">
          {can('services.edit') && <button className="btn btn-ghost" type="button" onClick={() => setSliderOpen(true)}>Manage slider</button>}
          <button className="btn btn-ghost" type="button" hidden={!can('services.edit')} onClick={() => { setTemplatesFirst(true); setCreateOpen(true) }}><LayoutTemplate size={16} /> Templates</button>
          <button className="btn btn-primary" type="button" hidden={!can('services.edit')} onClick={() => { setTemplatesFirst(false); setCreateOpen(true) }}><Plus size={16} /> Create Service</button>
        </div>
      </div>

      <div className="services-toolbar" aria-label="Service filters">
        <label className="services-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services…" aria-label="Search services" /></label>
        <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category"><option value="all">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)} aria-label="Filter by status"><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="legacy">Legacy</option><option value="archived">Archived</option></select>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : loading ? (
        <div className="service-card-grid service-card-skeleton-grid" aria-label="Loading services">{[1, 2, 3, 4].map((item) => <div className="service-card-skeleton" key={item}><span /><div><i /><i /><i /></div></div>)}</div>
      ) : filteredItems.length === 0 ? (
        <EmptyState title={items.length ? 'No matching services' : 'No services yet'} description={items.length ? 'Try changing the search or filters.' : 'Create a hidden Studio draft for your first service.'} action={!items.length ? <button className="btn btn-primary" type="button" hidden={!can('services.edit')} onClick={() => setCreateOpen(true)}><Plus size={16} /> Create Service</button> : undefined} />
      ) : (
        <div className="service-card-grid">
          {filteredItems.map((service) => {
            const studio = studioByService.get(service.id)
            const status = studioStatus(service, studio)
            const categoryName = service.category?.name || service.categoryName || ''
            const description = plainText(service.description || '')
            const displayName = studio?.draftName || service.name
            const updated = studio?.updatedAt || service.updatedAt
            const liveLabel = studio?.customerExperienceRuntime === 'STUDIO_V1' ? 'Studio Live' : service.isActive ? 'Legacy Live' : 'Hidden'
            return (
              <article key={service.id} className="service-admin-card" tabIndex={0} aria-label={`Open overview for ${displayName}`} onClick={() => setOverview(service)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); setOverview(service) } }}>
                <div className="service-admin-card-banner">
                  {service.bannerUrl ? <img className="service-admin-card-banner-img" src={service.bannerUrl} alt="" /> : <div className="service-admin-card-banner-fallback"><Wrench size={30} /></div>}
                  <div className="service-admin-card-icon-frame">{service.iconUrl ? <img src={service.iconUrl} alt={`${displayName} icon`} /> : <span className="service-admin-card-icon-fallback">Svc</span>}</div>
                  <div className="service-admin-card-shade" />
                  {categoryName ? <span className="service-category-badge" style={{ background: service.category?.color || '#2563EB' }} title={categoryName}>{categoryName}</span> : null}
                  <span className={`service-status-pill ${liveLabel !== 'Hidden' ? 'is-active' : 'is-inactive'}`}><CheckCircle2 size={13} />{liveLabel}</span>
                </div>
                <div className="service-admin-card-body">
                  <div className="service-card-chip-row"><span className={`service-home-type-chip ${service.fulfillmentType === 'HOME_VISIT' ? 'is-provided' : 'is-not-provided'}`}>{fulfillmentLabel(service)}</span><span className={`service-studio-chip is-${status}`}>{status === 'legacy' ? 'Legacy Service' : status === 'published' ? `Published v${studio?.publishedVersionNumber}` : status === 'archived' ? 'Archived' : `Draft v${studio?.draftVersionNumber}`}</span></div>
                  <div className="service-admin-card-title-row"><div><h3 title={displayName}>{displayName}</h3></div><button type="button" hidden={!can('services.edit')} className="service-edit-button" aria-label={`Edit current fields for ${displayName}`} title="Edit current service fields" onClick={(event) => { event.stopPropagation(); setEditing(service) }}><Pencil size={16} /></button></div>
                  <p>{description || 'No description'}</p>
                  <div className="service-card-studio-summary">{studio ? studio.bookingMode === 'DIRECT' ? <span>Direct Booking</span> : studio.categoryCount || studio.subServiceCount ? <span>{studio.categoryCount} {studio.categoryCount === 1 ? 'Category' : 'Categories'} · {studio.subServiceCount} Sub-services</span> : <span>Offerings not configured</span> : <span>Studio setup not created</span>}</div>
                  <div className="service-card-meta"><span>Fixed <strong>₹{(service.discountPrice ?? service.price).toLocaleString('en-IN')}</strong></span>{studio?.publishedVersionNumber ? <span>Latest v{studio.publishedVersionNumber}</span> : null}{studio?.activeVersionId ? <span>{studio.activeVersionId === studio.latestPublishedVersionId ? 'Latest is live' : 'Earlier version live'}</span> : null}{updated ? <span>Updated {formattedDate(updated)}</span> : null}</div>
                  <div className="service-admin-card-footer"><button className="btn btn-ghost btn-sm" type="button" onClick={(event) => { event.stopPropagation(); setOverview(service) }}><Eye size={15} /> Preview</button>{studio ? <button hidden={!can('services.edit')} className="btn btn-primary btn-sm service-studio-edit" type="button" onClick={(event) => { event.stopPropagation(); navigate(`/services/${service.id}/studio`) }}>Edit in Studio</button> : <button hidden={!can('services.edit')} className="btn btn-ghost btn-sm service-studio-edit" type="button" onClick={(event) => { event.stopPropagation(); void handleCreateDraft(service) }}>Create Studio Draft</button>}</div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {editing ? <ServiceFormModal service={editing} categories={categories} onCategoriesChange={setCategories} onClose={() => setEditing(null)} onSaved={(service) => { handleSaved(service); setEditing(null) }} onDeleted={handleDeleted} onCreate={async () => { throw new Error('Use Create Service to start a Studio draft') }} onUpdate={handleUpdate} onDelete={can('services.delete') ? handleDelete : undefined} /> : null}
      <ServiceOverviewDrawer service={overview} studio={overview ? studioByService.get(overview.id) : undefined} onClose={() => setOverview(null)} onCreateDraft={handleCreateDraft} />
      {createOpen ? <ServiceCreateChoiceModal key={templatesFirst ? 'templates' : 'choice'} open templatesFirst={templatesFirst} onClose={() => setCreateOpen(false)} onCreated={(serviceId) => navigate(`/services/${serviceId}/studio`)} /> : null}
      {sliderOpen && can('services.edit') && <ServiceSliderModal services={items} categories={categories} onClose={() => setSliderOpen(false)} />}
      {categoriesModalOpen ? <ServiceCategoriesManageModal onClose={() => setCategoriesModalOpen(false)} onChanged={(next) => { setCategories(next); void load() }} /> : null}
    </section>
  )
}
