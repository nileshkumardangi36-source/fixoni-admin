import { CheckCircle2, Globe2, MapPin, ShieldCheck, UsersRound } from 'lucide-react'
import type { ServiceOfferingsSection, ServiceProviderCoverageSection } from '../../../types'

type Props = {
  serviceId: string
  serviceName: string
  offerings: ServiceOfferingsSection
  value: ServiceProviderCoverageSection
  onChange: (value: ServiceProviderCoverageSection) => void
}

export function ProviderCoverageEditor({ serviceId, serviceName, offerings, value, onChange }: Props) {
  const patch = (next: Partial<ServiceProviderCoverageSection>) => onChange({ ...value, ...next })
  const configure = () => patch({
    configured: true,
    mainCapability: {
      id: value.mainCapability.id || `service:${serviceId}`,
      label: value.mainCapability.label || serviceName || 'Service provider',
      providerSelectable: value.mainCapability.providerSelectable !== false,
    },
  })
  const requirementFor = (subServiceId: string) => value.subServiceRequirements.find((item) => item.subServiceId === subServiceId)
  const updateRequirement = (subServiceId: string, update: Partial<ServiceProviderCoverageSection['subServiceRequirements'][number]>) => {
    const current = requirementFor(subServiceId) || { subServiceId, mode: 'INHERIT' as const, capabilityId: '', capabilityLabel: '' }
    const next = { ...current, ...update }
    patch({ subServiceRequirements: [...value.subServiceRequirements.filter((item) => item.subServiceId !== subServiceId), next] })
  }

  if (!value.configured) return <>
    <div className="studio-editor-heading provider-coverage-heading"><div><span>Service Setup</span><h2>Provider &amp; Coverage</h2></div><p>Define the approved skills and geographic rules used to find a qualified Provider.</p></div>
    <section className="studio-section provider-coverage-empty"><span><UsersRound size={24} /></span><h3>Provider requirements not configured</h3><p>Configure one stable Provider capability and choose whether customer location affects matching.</p><button className="btn btn-primary" type="button" onClick={configure}>Configure Provider Requirements</button></section>
  </>

  return <>
    <div className="studio-editor-heading provider-coverage-heading"><div><span>Service Setup</span><h2>Provider &amp; Coverage</h2></div><p>Provider qualification and coverage rules are versioned with this Service.</p></div>
    <section className="studio-section"><div className="studio-section-heading"><h3>Who can provide?</h3><p>Only approved Providers holding every required capability remain eligible.</p></div><div className="provider-capability-card"><ShieldCheck size={22} /><div><strong>Provider Capability</strong><small>Providers must be approved to provide:</small></div></div><div className="studio-form-grid two-col"><label className="field"><span>Stable capability ID *</span><input value={value.mainCapability.id} onChange={(e) => patch({ mainCapability: { ...value.mainCapability, id: e.target.value } })} /><small>Keep this stable even if the visible name changes.</small></label><label className="field"><span>Provider capability label *</span><input value={value.mainCapability.label} onChange={(e) => patch({ mainCapability: { ...value.mainCapability, label: e.target.value } })} /></label></div><label className="studio-toggle-row"><span><strong>Allow Providers to select this Service</strong><small>Show this capability in Provider onboarding and Services &amp; Skills.</small></span><input type="checkbox" checked={value.mainCapability.providerSelectable} onChange={(e) => patch({ mainCapability: { ...value.mainCapability, providerSelectable: e.target.checked } })} /></label></section>
    <section className="studio-section"><div className="studio-section-heading"><h3>Where?</h3><p>Choose whether physical distance is part of eligibility and ranking.</p></div><div className="studio-choice-grid two"><label className={value.coverageMode === 'LOCATION_BASED' ? 'is-selected' : ''}><input type="radio" checked={value.coverageMode === 'LOCATION_BASED'} onChange={() => patch({ coverageMode: 'LOCATION_BASED' })} /><MapPin size={20} /><span><strong>Location based</strong><small>Customer location, Provider radius and geographic tiers apply.</small></span></label><label className={value.coverageMode === 'LOCATION_FREE' ? 'is-selected' : ''}><input type="radio" checked={value.coverageMode === 'LOCATION_FREE'} onChange={() => patch({ coverageMode: 'LOCATION_FREE' })} /><Globe2 size={20} /><span><strong>Location-free / Remote</strong><small>Qualified Providers may be matched regardless of physical distance.</small></span></label></div></section>
    <section className="studio-section"><div className="studio-section-heading"><h3>Dispatch behavior</h3><p>The existing controlled offer-and-claim engine remains authoritative.</p></div><div className="provider-dispatch-summary"><CheckCircle2 size={19} /><div><strong>{value.coverageMode === 'LOCATION_FREE' ? 'Platform-wide qualified pool' : 'Capability + service-area pool'}</strong><p>{value.coverageMode === 'LOCATION_FREE' ? 'Distance is removed from eligibility, scoring and tie-breaks. Remaining operational weights are normalized.' : 'Capability is a hard filter; current radius, distance scoring and geographic expansion remain active.'}</p></div></div></section>
    <section className="studio-section"><div className="studio-section-heading"><h3>Sub-service requirements</h3><p>Inherit the main capability or require a distinct approved specialization.</p></div><div className="provider-requirement-list">{offerings.categories.flatMap((category) => category.subServices.map((sub) => ({ category, sub }))).map(({ category, sub }) => { const requirement = requirementFor(sub.id) || { subServiceId: sub.id, mode: 'INHERIT' as const, capabilityId: '', capabilityLabel: '' }; return <article key={sub.id}><div><small>{category.title}</small><strong>{sub.title}</strong></div><select value={requirement.mode} onChange={(e) => updateRequirement(sub.id, { mode: e.target.value as 'INHERIT' | 'CAPABILITY', capabilityId: '', capabilityLabel: '' })}><option value="INHERIT">Inherit main capability</option><option value="CAPABILITY">Specific capability</option></select>{requirement.mode === 'CAPABILITY' ? <div className="provider-requirement-fields"><input aria-label={`${sub.title} capability ID`} placeholder="Stable capability ID" value={requirement.capabilityId} onChange={(e) => updateRequirement(sub.id, { capabilityId: e.target.value })} /><input aria-label={`${sub.title} capability label`} placeholder="Provider-facing label" value={requirement.capabilityLabel} onChange={(e) => updateRequirement(sub.id, { capabilityLabel: e.target.value })} /></div> : <span className="provider-inherit-label">{value.mainCapability.label}</span>}</article> })}{offerings.categories.every((category) => category.subServices.length === 0) ? <p className="provider-empty-copy">No Sub-services are configured. The main capability applies to direct bookings.</p> : null}</div></section>
  </>
}

export function ProviderCoverageInspector({ value }: { value: ServiceProviderCoverageSection }) {
  return <><div className="studio-inspector-heading"><span>Inspector</span><h2>Provider &amp; Coverage</h2></div><div className="studio-inspector-card"><span>Version pinned</span><p>Bookings snapshot requirements from the immutable published Service version. Draft edits never change in-flight bookings.</p></div><dl className="studio-inspector-list"><div><dt>Status</dt><dd>{value.configured ? 'Configured' : 'Needs setup'}</dd></div><div><dt>Coverage</dt><dd>{value.coverageMode === 'LOCATION_FREE' ? 'Location-free' : 'Location based'}</dd></div><div><dt>Capability</dt><dd>{value.mainCapability.label || 'Not set'}</dd></div></dl><div className="studio-inspector-note"><ShieldCheck size={16} /><p>Capability possession affects eligibility only. It is never an extra ranking reward.</p></div></>
}
