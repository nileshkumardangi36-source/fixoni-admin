import { useAdmin } from '../../adminContext'
import { API_BASE_URL } from '../../api/client'
import { Eye, PencilLine } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { ServiceStudioLibraryItem, TechnicianService } from '../../types'
import { FULFILLMENT_LABELS } from '../../utils/displayAdapters'
import { Drawer } from '../ui/Drawer'

type Props = {
  service: TechnicianService | null
  studio?: ServiceStudioLibraryItem
  onClose: () => void
  onCreateDraft: (service: TechnicianService) => Promise<void>
}

function priceSummary(service: TechnicianService) {
  const amount = service.discountPrice ?? service.price
  return `Fixed ₹${Number(amount || 0).toLocaleString('en-IN')}`
}

function fulfillmentLabel(service: TechnicianService) {
  return FULFILLMENT_LABELS[service.fulfillmentType || 'HOME_VISIT']?.label || 'Custom fulfillment'
}

function customerPreviewUrl(serviceId: string) {
  const apiBase = API_BASE_URL.replace(/\/api$/, '')
  return `${apiBase}/s/${serviceId}`
}

export function ServiceOverviewDrawer({ service, studio, onClose, onCreateDraft }: Props) {
  const { can } = useAdmin()
  const navigate = useNavigate()
  if (!service) return null
  const updated = studio?.updatedAt || service.updatedAt
  const runtimeLabel = studio?.customerExperienceRuntime === 'STUDIO_V1' ? 'Studio runtime' : service.isActive ? 'Legacy runtime' : 'Hidden runtime'

  return (
    <Drawer
      open
      onClose={onClose}
      title="Service Overview"
      subtitle="Quick inspection · editing stays in the appropriate workspace"
      width={520}
      className="service-overview-drawer"
      footer={
        <div className="service-overview-actions">
          <a className="btn btn-ghost" href={customerPreviewUrl(service.id)} target="_blank" rel="noreferrer"><Eye size={16} /> Preview Customer Experience</a>
          {studio ? (
            <button className="btn btn-primary" type="button" hidden={!can('services.edit')} onClick={() => navigate(`/services/${service.id}/studio`)}><PencilLine size={16} /> Edit in Service Studio</button>
          ) : (
            <button className="btn btn-primary" type="button" hidden={!can('services.edit')} onClick={() => void onCreateDraft(service)}>Create Studio Draft</button>
          )}
        </div>
      }
    >
      <div className="service-overview-hero">
        <div className="service-overview-icon">{service.iconUrl ? <img src={service.iconUrl} alt="" /> : <span>Svc</span>}</div>
        <div><h3>{studio?.draftName || service.name}</h3><div className="service-overview-badges"><span className={`badge ${runtimeLabel !== 'Hidden runtime' ? 'success' : 'warning'}`}>{runtimeLabel}</span>{studio?.publishedVersionNumber ? <span className="badge brand">Latest published v{studio.publishedVersionNumber}</span> : studio ? <span className="badge warning">Draft v{studio.draftVersionNumber}</span> : <span className="badge">Legacy Service</span>}</div></div>
      </div>

      <section className="service-overview-section"><h4>General</h4><dl><div><dt>Category</dt><dd>{service.category?.name || service.categoryName || 'Not set'}</dd></div><div><dt>Fulfillment</dt><dd>{fulfillmentLabel(service)}</dd></div><div><dt>Pricing</dt><dd>{priceSummary(service)}</dd></div></dl></section>

      <section className="service-overview-section"><h4>Studio</h4>{studio ? <dl><div><dt>Booking structure</dt><dd>{studio.bookingMode === 'DIRECT' ? 'Direct Booking' : 'Offerings / Sub-services'}</dd></div>{studio.bookingMode === 'OFFERINGS' ? <><div><dt>Categories</dt><dd>{studio.categoryCount}</dd></div><div><dt>Sub-services</dt><dd>{studio.subServiceCount}</dd></div></> : null}<div><dt>Draft</dt><dd>v{studio.draftVersionNumber}</dd></div>{studio.publishedVersionNumber ? <div><dt>Latest published</dt><dd>v{studio.publishedVersionNumber}</dd></div> : null}<div><dt>Active runtime</dt><dd>{studio.customerExperienceRuntime === 'STUDIO_V1' ? studio.activeVersionId === studio.latestPublishedVersionId ? 'Latest Studio version' : 'Earlier Studio version' : 'Legacy'}</dd></div><div><dt>Draft state</dt><dd>{studio.hasUnpublishedChanges ? 'Unpublished changes' : 'Matches latest published version'}</dd></div></dl> : <div className="service-overview-legacy"><strong>Studio setup not created</strong><p>This legacy service continues using its current fields and runtime behavior.</p></div>}</section>

      {updated ? <section className="service-overview-section"><h4>Updated</h4><p className="service-overview-date">{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(updated))}</p></section> : null}
    </Drawer>
  )
}
