import { AlertCircle, Check, Image as ImageIcon, LoaderCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { evaluateStudioConfiguration } from '../../../api/serviceStudio'
import type { ServiceStudioEvaluation, ServiceStudioSections } from '../../../types'
import { money } from './studioHelpers'

type Props = { serviceId: string; sections: ServiceStudioSections }

export function SelectionPreview({ serviceId, sections }: Props) {
  const [subIds, setSubIds] = useState<string[]>([])
  const [optionIds, setOptionIds] = useState<string[]>([])
  const [evaluation, setEvaluation] = useState<ServiceStudioEvaluation | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const allSubs = useMemo(() => sections.offerings.categories.flatMap((category) => category.subServices.map((sub) => ({ category, sub }))), [sections.offerings.categories])

  useEffect(() => {
    let alive = true
    const timer = window.setTimeout(async () => {
      setLoading(true); setError('')
      try {
        const result = await evaluateStudioConfiguration(serviceId, { selectedSubServiceIds: subIds, selectedOptionIds: optionIds })
        if (!alive) return
        setEvaluation(result.data)
        if (result.data.normalizedSelections.selectedSubServiceIds.join('|') !== subIds.join('|')) setSubIds(result.data.normalizedSelections.selectedSubServiceIds)
        if (result.data.normalizedSelections.selectedOptionIds.join('|') !== optionIds.join('|')) setOptionIds(result.data.normalizedSelections.selectedOptionIds)
      } catch (caught) { if (alive) setError(caught instanceof Error ? caught.message : 'Preview evaluation failed') }
      finally { if (alive) setLoading(false) }
    }, 220)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [optionIds, serviceId, subIds, sections])

  function toggleSub(id: string) {
    setSubIds((current) => {
      if (current.includes(id)) { setOptionIds((options) => options.filter((optionId) => !allSubs.find((entry) => entry.sub.id === id)?.sub.optionGroups.some((group) => group.options.some((option) => option.id === optionId)))); return current.filter((item) => item !== id) }
      return sections.offerings.selection.mode === 'SINGLE' ? [id] : [...current, id]
    })
  }

  function toggleOption(id: string, groupType: string, siblingIds: string[]) {
    setOptionIds((current) => current.includes(id) ? current.filter((item) => item !== id) : groupType === 'SINGLE' ? [...current.filter((item) => !siblingIds.includes(item)), id] : [...current, id])
  }

  return <section className="studio-section selection-preview">
    <div className="studio-section-heading preview-heading"><div><h3>Admin Selection Preview</h3><p>Uses the draft evaluator API. It does not call booking creation or change customer runtime.</p></div>{loading ? <LoaderCircle className="spin" size={18} /> : null}</div>
    {sections.basics.bookingMode === 'DIRECT' ? <div className="preview-direct"><strong>{sections.basics.name || 'Untitled service'}</strong><span>{sections.pricing.direct.mode === 'INSPECTION' ? 'Inspection pricing' : money(sections.pricing.direct.amountMinor)}</span></div> : null}
    {sections.basics.bookingMode === 'OFFERINGS' ? <div className="preview-catalog">{sections.offerings.categories.map((category) => <div className="preview-category" key={category.id}>{category.display.showHeading ? <h4>{category.title}</h4> : null}{category.display.showDescription && category.shortDescription ? <p>{category.shortDescription}</p> : null}<div className="preview-sub-grid">{category.subServices.map((sub) => { const selected = subIds.includes(sub.id); return <article className={`preview-sub-card is-${sub.media.layout.toLowerCase()} ${selected ? 'is-selected' : ''}`} key={sub.id}>{sub.media.url ? <img src={sub.media.url} alt="" /> : sub.media.layout !== 'NONE' ? <span className="preview-image-fallback"><ImageIcon size={20} /></span> : null}<div><strong>{sub.title}</strong><small>{sub.shortDescription}</small><span>{sub.pricing.mode === 'INSPECTION' ? 'Inspection pricing' : sub.pricing.mode === 'STARTING_FROM' ? `Starts ${money(sub.pricing.amountMinor)}` : sub.pricing.mode === 'FIXED' ? money(sub.pricing.amountMinor) : sub.pricing.mode === 'OPTION_BASED' ? 'Configured by Options' : 'No base price'}</span></div><button className={selected ? 'is-selected' : ''} type="button" onClick={() => toggleSub(sub.id)}>{selected ? <><Check size={14} /> Selected</> : 'Add'}</button></article>})}</div></div>)}</div> : null}
    {subIds.map((subId) => { const sub = allSubs.find((entry) => entry.sub.id === subId)?.sub; if (!sub) return null; return <div className="preview-option-groups" key={sub.id}>{sub.optionGroups.filter((group) => evaluation?.visibleGroupIds.includes(group.id) ?? group.visibility.mode === 'ALWAYS').map((group) => <fieldset key={group.id}><legend>{group.title}{group.selection.required ? ' *' : ''}</legend><p>{group.shortDescription}</p><div className={`preview-options is-${group.displayStyle.toLowerCase()}`}>{group.options.map((option) => { const selected = optionIds.includes(option.id); return <button type="button" className={selected ? 'is-selected' : ''} key={option.id} onClick={() => toggleOption(option.id, group.selection.type, group.options.map((item) => item.id))}>{option.thumbnailUrl ? <img src={option.thumbnailUrl} alt="" /> : null}<span><strong>{option.title}</strong><small>{option.priceEffect.type === 'ADD' ? `+${money(option.priceEffect.amountMinor)}` : option.priceEffect.type === 'SET' ? money(option.priceEffect.amountMinor) : 'Included'}</small></span>{selected ? <Check size={15} /> : null}</button>})}</div></fieldset>)}</div> })}
    {error ? <div className="preview-error"><AlertCircle size={16} /> {error}</div> : null}
    {evaluation ? <div className="preview-total"><div><span>Configured total</span><strong>{money(evaluation.configuredTotalMinor)}</strong></div>{evaluation.lineItems.length ? <details><summary>Price breakdown</summary>{evaluation.lineItems.map((item) => <p key={`${item.kind}-${item.id}`}><span>{item.label} <small>{item.effect}</small></span><strong>{item.effect === 'ADD' ? '+' : ''}{money(item.amountMinor)}</strong></p>)}</details> : null}{evaluation.validationErrors.length ? <ul className="preview-validation">{evaluation.validationErrors.map((item, index) => <li key={`${item.code}-${index}`}>{item.message}</li>)}</ul> : null}</div> : null}
  </section>
}

