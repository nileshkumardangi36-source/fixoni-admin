import type { ServiceStudioSections } from '../../../types'
import { money, type StudioEntitySelection } from './studioHelpers'
import { SelectionPreview } from './SelectionPreview'

type Props = {
  serviceId: string
  sections: ServiceStudioSections
  onChange: (value: ServiceStudioSections) => void
  onSelect: (value: StudioEntitySelection) => void
}

export function PricingStudio({ serviceId, sections, onChange, onSelect }: Props) {
  const direct = sections.pricing.direct
  const patchDirect = (patch: Partial<typeof direct>) => onChange({ ...sections, pricing: { ...sections.pricing, direct: { ...direct, ...patch } } })
  return <>
    <div className="studio-editor-heading"><div><span>Service Setup</span><h2>Pricing</h2></div><p>Configure declarative draft pricing. Final booking totals remain server-authoritative.</p></div>
    {sections.basics.bookingMode === 'DIRECT' ? <section className="studio-section"><div className="studio-section-heading"><h3>Direct Service Price</h3><p>Actual price is authoritative. Regular price is optional display-only comparison pricing.</p></div><div className="studio-form-grid three-col"><label className="field"><span>Price mode</span><select value={direct.mode} onChange={(event) => patchDirect({ mode: event.target.value as typeof direct.mode, ...(event.target.value === 'INSPECTION' ? { amountMinor: 0, regularAmountMinor: null } : {}) })}><option value="FIXED">Fixed</option><option value="STARTING_FROM">Starting from</option><option value="INSPECTION">Inspection pricing</option></select></label>{direct.mode !== 'INSPECTION' ? <><label className="field"><span>Actual price (₹)</span><input type="number" min={0} step="0.01" value={direct.amountMinor / 100} onChange={(event) => patchDirect({ amountMinor: Math.max(0, Math.round(Number(event.target.value || 0) * 100)) })} /><small>Charged amount: {money(direct.amountMinor)}.</small></label><label className="field"><span>Regular price (₹)</span><input type="number" min={direct.amountMinor / 100} step="0.01" value={direct.regularAmountMinor == null ? '' : direct.regularAmountMinor / 100} placeholder="Optional" onChange={(event) => patchDirect({ regularAmountMinor: event.target.value === '' ? null : Math.max(0, Math.round(Number(event.target.value) * 100)) })} /><small>Shown struck through only when higher than actual.</small></label></> : null}</div></section> : <section className="studio-section"><div className="studio-section-heading"><h3>Offering Prices</h3><p>Edit each Sub-service and its nested Option price effects in the Inspector.</p></div><div className="pricing-offering-list">{sections.offerings.categories.map((category) => <div key={category.id}><h4>{category.title}</h4>{category.subServices.map((sub) => <button type="button" key={sub.id} onClick={() => onSelect({ type: 'subService', id: sub.id })}><span><strong>{sub.title}</strong><small>{sub.optionGroups.reduce((sum, group) => sum + group.options.length, 0)} Options</small></span><strong>{sub.pricing.mode === 'INSPECTION' ? 'Inspection' : sub.pricing.mode === 'OPTION_BASED' ? 'Option-based' : sub.pricing.mode === 'NONE' ? 'Not set' : money(sub.pricing.amountMinor)}</strong></button>)}</div>)}</div></section>}
    <SelectionPreview serviceId={serviceId} sections={sections} />
  </>
}
