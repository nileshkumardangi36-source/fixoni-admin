import { ChevronRight, GripVertical, Image as ImageIcon, Plus } from 'lucide-react'
import type { ServiceOfferingsSection } from '../../../types'
import { makeCategory, makeSubService, money, moveItem, type StudioEntitySelection } from './studioHelpers'

type Props = {
  value: ServiceOfferingsSection
  selected: StudioEntitySelection
  onSelect: (selection: StudioEntitySelection) => void
  onChange: (value: ServiceOfferingsSection, reconcileOnFailure?: boolean) => void
}

function priceLabel(mode: string, amount: number) {
  if (mode === 'INSPECTION') return 'Inspection pricing'
  if (mode === 'OPTION_BASED') return 'Option-based'
  if (mode === 'NONE') return 'Price not set'
  return `${mode === 'STARTING_FROM' ? 'Starting ' : ''}${money(amount)}`
}

export function OfferingsBuilder({ value, selected, onSelect, onChange }: Props) {
  function addCategory() {
    const category = makeCategory(value.categories.length + 1)
    onChange({ ...value, categories: [...value.categories, category] })
    onSelect({ type: 'category', id: category.id })
  }

  function addSubService(categoryId: string) {
    const total = value.categories.reduce((sum, item) => sum + item.subServices.length, 0)
    const subService = makeSubService(total + 1)
    onChange({ ...value, categories: value.categories.map((category) => category.id === categoryId ? { ...category, subServices: [...category.subServices, subService] } : category) })
    onSelect({ type: 'subService', id: subService.id })
  }

  return (
    <>
      <div className="studio-editor-heading offerings-heading">
        <div><span>Service Setup</span><h2>Offerings &amp; Categories</h2></div>
        <button className="btn btn-primary" type="button" onClick={addCategory}><Plus size={16} /> Add Category</button>
      </div>

      <section className="studio-section offerings-selection-rule">
        <div className="studio-section-heading"><h3>Customer Selection</h3><p>Control whether customers configure one or several Sub-services.</p></div>
        <div className="studio-form-grid three-col">
          <label className="field"><span>Selection mode</span><select value={value.selection.mode} onChange={(event) => onChange({ ...value, selection: { ...value.selection, mode: event.target.value as 'SINGLE' | 'MULTIPLE', maxSelections: event.target.value === 'SINGLE' ? 1 : value.selection.maxSelections } })}><option value="SINGLE">Single Sub-service</option><option value="MULTIPLE">Multiple Sub-services</option></select></label>
          <label className="field"><span>Minimum</span><input type="number" min={0} value={value.selection.minSelections} onChange={(event) => onChange({ ...value, selection: { ...value.selection, minSelections: Number(event.target.value) } })} /></label>
          <label className="field"><span>Maximum</span><input type="number" min={value.selection.mode === 'SINGLE' ? 1 : 0} disabled={value.selection.mode === 'SINGLE'} value={value.selection.maxSelections ?? ''} placeholder="No limit" onChange={(event) => onChange({ ...value, selection: { ...value.selection, maxSelections: event.target.value === '' ? null : Number(event.target.value) } })} /></label>
        </div>
      </section>

      {value.categories.length === 0 ? (
        <div className="studio-empty-builder"><ImageIcon size={30} /><h3>Build the customer offering menu</h3><p>Add a Category, then add bookable Sub-services inside it. Nothing here changes the production customer app in Phase 2.</p><button className="btn btn-primary" type="button" onClick={addCategory}><Plus size={16} /> Add first Category</button></div>
      ) : (
        <div className="offering-category-list">
          {value.categories.map((category) => (
            <section
              className={`offering-category-card ${selected?.type === 'category' && selected.id === category.id ? 'is-selected' : ''}`}
              key={category.id}
              draggable
              onDragStart={(event) => { event.dataTransfer.setData('application/x-fixoni-category', category.id); event.dataTransfer.effectAllowed = 'move' }}
              onDragOver={(event) => { if (event.dataTransfer.types.includes('application/x-fixoni-category')) event.preventDefault() }}
              onDrop={(event) => { const dragged = event.dataTransfer.getData('application/x-fixoni-category'); if (dragged) { event.preventDefault(); onChange({ ...value, categories: moveItem(value.categories, dragged, category.id) }, true) } }}
            >
              <button className="offering-category-header" type="button" onClick={() => onSelect({ type: 'category', id: category.id })}>
                <GripVertical size={18} className="drag-handle" /><div><h3>{category.title}</h3><p>{category.shortDescription || 'No Category description'}</p></div><span>{category.subServices.length} Sub-service{category.subServices.length === 1 ? '' : 's'} <ChevronRight size={16} /></span>
              </button>
              <div className="offering-subservice-list">
                {category.subServices.map((sub) => (
                  <button
                    type="button"
                    draggable
                    className={`offering-subservice-row ${selected?.type === 'subService' && selected.id === sub.id ? 'is-selected' : ''}`}
                    key={sub.id}
                    onClick={() => onSelect({ type: 'subService', id: sub.id })}
                    onDragStart={(event) => { event.stopPropagation(); event.dataTransfer.setData('application/x-fixoni-subservice', JSON.stringify({ id: sub.id, categoryId: category.id })); event.dataTransfer.effectAllowed = 'move' }}
                    onDragOver={(event) => { if (event.dataTransfer.types.includes('application/x-fixoni-subservice')) event.preventDefault() }}
                    onDrop={(event) => {
                      const raw = event.dataTransfer.getData('application/x-fixoni-subservice'); if (!raw) return
                      event.preventDefault(); event.stopPropagation()
                      const dragged = JSON.parse(raw) as { id: string; categoryId: string }
                      if (dragged.id === sub.id) return
                      let moved = null as typeof sub | null
                      const stripped = value.categories.map((item) => ({ ...item, subServices: item.subServices.filter((candidate) => { if (candidate.id === dragged.id) { moved = candidate; return false } return true }) }))
                      if (!moved) return
                      onChange({ ...value, categories: stripped.map((item) => item.id === category.id ? { ...item, subServices: [...item.subServices.slice(0, item.subServices.findIndex((candidate) => candidate.id === sub.id)), moved!, ...item.subServices.slice(item.subServices.findIndex((candidate) => candidate.id === sub.id))] } : item) }, true)
                    }}
                  >
                    <GripVertical size={16} className="drag-handle" />
                    <span className={`offering-sub-image is-${sub.media.layout.toLowerCase()}`}>{sub.media.url ? <img src={sub.media.url} alt="" /> : <ImageIcon size={18} />}</span>
                    <span className="offering-sub-copy"><strong>{sub.title}</strong><small>{sub.shortDescription || 'No description'}</small></span>
                    <span className="offering-sub-meta"><strong>{priceLabel(sub.pricing.mode, sub.pricing.amountMinor)}</strong><small>{sub.optionGroups.length} Option Group{sub.optionGroups.length === 1 ? '' : 's'}</small></span>
                    <ChevronRight size={17} />
                  </button>
                ))}
                <button className="offering-add-sub" type="button" onClick={() => addSubService(category.id)}><Plus size={15} /> Add Sub-service</button>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
