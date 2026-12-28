import { ArrowDown, ArrowUp, Copy, Image as ImageIcon, Images, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { uploadImage, uploadVideo } from '../../../api/uploads'
import { showToast } from '../../Toast'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { AdminImageUploadControl } from '../../products/AdminImageUploadControl'
import type { ServiceOfferingCategory, ServiceOfferingsSection, ServiceOption, ServiceOptionGroup, ServiceSubService } from '../../../types'
import {
  dependencyUses,
  duplicateCategory,
  duplicateGroup,
  duplicateOption,
  duplicateSubService,
  findCategory,
  findGroup,
  findOption,
  findSubService,
  keyFrom,
  makeGroup,
  makeOption,
  moveItem,
  studioId,
  updateCategory,
  updateGroup,
  updateOption,
  updateSubService,
  type StudioEntitySelection,
} from './studioHelpers'
import { Modal } from '../../ui/Modal'
import { TimelineEditor, type TimelineSlide } from '../../media/TimelineEditor'
import { TimelinePreview } from '../../media/TimelinePreview'
import './optionInspector.css'
import { ContentBlockInspector, ContentBlockList, PreviewBlock } from './ContentComposer'

type Props = {
  value: ServiceOfferingsSection
  selected: StudioEntitySelection
  initialTab?: 'general' | 'pricing'
  onSelect: (selection: StudioEntitySelection) => void
  onChange: (value: ServiceOfferingsSection, reconcileOnFailure?: boolean) => void
}

type DeleteTarget = { type: NonNullable<StudioEntitySelection>['type']; id: string; label: string; message: string }

function amountFromInput(value: string) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? Math.round(number * 100) : 0
}

function MediaUpload({ accept = 'image/*', label, busy, onFile, onExisting }: { accept?: string; label: string; busy: boolean; onFile: (file: File) => void; onExisting?: (url: string) => void }) {
  const video = accept.startsWith('video')
  return <AdminImageUploadControl label={label} busy={busy} accept={video ? 'video' : 'image'} onFiles={(files) => { const file = Array.from(files)[0]; if (file) onFile(file) }} onExisting={onExisting ? (assets) => { const asset = assets[0]; if (asset) onExisting(asset.playbackUrl || asset.url) } : undefined} />
}

export function OfferingsInspector({ value, selected, initialTab = 'general', onSelect, onChange }: Props) {
  const [tab, setTab] = useState<'general' | 'pricing' | 'selection' | 'options' | 'details'>(initialTab)
  const [uploading, setUploading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)

  async function upload(file: File, video: boolean, apply: (url: string) => void) {
    setUploading(true)
    try {
      const result = video ? await uploadVideo(file, 'service-studio/categories') : await uploadImage(file, 'service-studio/offerings')
      apply(result.data.url)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Upload failed', 'error')
    } finally { setUploading(false) }
  }

  function requestDelete(target: DeleteTarget) {
    const uses = dependencyUses(value, target.id)
    if (uses.length) {
      showToast(`Cannot delete: used by ${uses.join(', ')}`, 'error')
      return
    }
    setDeleteTarget(target)
  }

  function confirmDelete() {
    if (!deleteTarget) return
    let next = value
    if (deleteTarget.type === 'category') next = { ...value, categories: value.categories.filter((item) => item.id !== deleteTarget.id) }
    if (deleteTarget.type === 'subService') next = { ...value, categories: value.categories.map((category) => ({ ...category, subServices: category.subServices.filter((item) => item.id !== deleteTarget.id) })) }
    if (deleteTarget.type === 'group') next = { ...value, categories: value.categories.map((category) => ({ ...category, subServices: category.subServices.map((sub) => ({ ...sub, optionGroups: sub.optionGroups.filter((item) => item.id !== deleteTarget.id) })) })) }
    if (deleteTarget.type === 'option') next = { ...value, categories: value.categories.map((category) => ({ ...category, subServices: category.subServices.map((sub) => ({ ...sub, optionGroups: sub.optionGroups.map((group) => ({ ...group, options: group.options.filter((item) => item.id !== deleteTarget.id) })) })) })) }
    onChange(next); onSelect(null); setDeleteTarget(null)
  }

  function duplicateSelected() {
    if (!selected) return
    if (selected.type === 'category') {
      const source = findCategory(value, selected.id); if (!source) return
      const copy = duplicateCategory(source); onChange({ ...value, categories: [...value.categories, copy] }); onSelect({ type: 'category', id: copy.id })
    }
    if (selected.type === 'subService') {
      const source = findSubService(value, selected.id); if (!source) return
      const copy = duplicateSubService(source.subService)
      onChange(updateCategory(value, source.category.id, (category) => ({ ...category, subServices: [...category.subServices, copy] }))); onSelect({ type: 'subService', id: copy.id })
    }
    if (selected.type === 'group') {
      const source = findGroup(value, selected.id); if (!source) return
      const copy = duplicateGroup(source.group)
      onChange(updateSubService(value, source.subService.id, (sub) => ({ ...sub, optionGroups: [...sub.optionGroups, copy] }))); onSelect({ type: 'group', id: copy.id })
    }
    if (selected.type === 'option') {
      const source = findOption(value, selected.id); if (!source) return
      const copy = duplicateOption(source.option)
      onChange(updateGroup(value, source.group.id, (group) => ({ ...group, options: [...group.options, copy] }))); onSelect({ type: 'option', id: copy.id })
    }
    showToast('Duplicated with new stable IDs. Review any conditional visibility references.', 'info')
  }

  if (!selected) return <InspectorEmpty />
  const category = selected.type === 'category' ? findCategory(value, selected.id) : undefined
  const subEntry = selected.type === 'subService' ? findSubService(value, selected.id) : undefined
  const groupEntry = selected.type === 'group' ? findGroup(value, selected.id) : undefined
  const optionEntry = selected.type === 'option' ? findOption(value, selected.id) : undefined

  return (
    <>
      <div className="studio-inspector-heading"><span>Inspector</span><h2>{category ? 'Category' : subEntry ? 'Sub-service' : groupEntry ? 'Option Group' : 'Option'}</h2></div>
      {category ? <CategoryInspector category={category} uploading={uploading} upload={upload} onChange={(next) => onChange(updateCategory(value, category.id, () => next))} onDuplicate={duplicateSelected} onDelete={() => requestDelete({ type: 'category', id: category.id, label: category.title, message: `Delete “${category.title}” and its ${category.subServices.length} Sub-services? This cannot be undone after the draft is saved.` })} /> : null}
      {subEntry ? <SubServiceInspector value={value} sub={subEntry.subService} tab={tab} setTab={setTab} uploading={uploading} upload={upload} onSelect={onSelect} onDuplicate={duplicateSelected} onChange={(next) => onChange(updateSubService(value, subEntry.subService.id, () => next))} onDelete={() => requestDelete({ type: 'subService', id: subEntry.subService.id, label: subEntry.subService.title, message: `Delete “${subEntry.subService.title}” and all nested Option Groups?` })} /> : null}
      {groupEntry ? <GroupInspector value={value} group={groupEntry.group} sub={groupEntry.subService} onSelect={onSelect} onDuplicate={duplicateSelected} onReorder={(targetId) => onChange(updateSubService(value, groupEntry.subService.id, (sub) => ({ ...sub, optionGroups: moveItem(sub.optionGroups, groupEntry.group.id, targetId) })), true)} onChange={(next) => onChange(updateGroup(value, groupEntry.group.id, () => next))} onDelete={() => requestDelete({ type: 'group', id: groupEntry.group.id, label: groupEntry.group.title, message: `Delete “${groupEntry.group.title}” and all of its Options?` })} /> : null}
      {optionEntry ? <OptionInspector key={optionEntry.option.id} parentImage={optionEntry.subService.media.url || optionEntry.subService.details.heroMediaUrl} option={optionEntry.option} group={optionEntry.group} allowSetPrice={['NONE', 'OPTION_BASED'].includes(optionEntry.subService.pricing.mode)} uploading={uploading} upload={upload} onDuplicate={duplicateSelected} onReorder={(targetId) => onChange(updateGroup(value, optionEntry.group.id, (group) => ({ ...group, options: moveItem(group.options, optionEntry.option.id, targetId) })), true)} onChange={(next) => onChange(updateOption(value, optionEntry.option.id, () => next))} onDelete={() => requestDelete({ type: 'option', id: optionEntry.option.id, label: optionEntry.option.title, message: `Delete Option “${optionEntry.option.title}”?` })} /> : null}
      {!category && !subEntry && !groupEntry && !optionEntry ? <InspectorEmpty /> : null}
      <ConfirmDialog open={Boolean(deleteTarget)} title={`Delete ${deleteTarget?.label || 'item'}?`} message={deleteTarget?.message || ''} destructive confirmLabel="Delete" onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} />
    </>
  )
}

function DetailGallery({ slides = [], onChange }: {
  slides?: TimelineSlide[]
  onChange: (slides: TimelineSlide[]) => void
}) {
  const [draft, setDraft] = useState<TimelineSlide[] | null>(null)
  const [busy, setBusy] = useState(false)
  const close = () => setDraft(null)
  return <div className="service-detail-gallery">
    <strong>Details gallery</strong>
    <small>Photos and videos play at the top of the details sheet. The card image stays the same.</small>
    <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDraft(slides)}>
      <Images size={16} />{slides.length ? `Edit gallery · ${slides.length}` : 'Add photos or videos'}
    </button>
    <Modal open={draft !== null} title="Details gallery" loading={busy} className="service-gallery-dialog"
      onClose={() => {
        // Escape inside the nested library or upload metadata dialog should keep this draft open.
        const dialog = document.activeElement?.closest('[role="dialog"]')
        if (!dialog || dialog.classList.contains('service-gallery-dialog')) close()
      }}
      subtitle="Arrange the slides in playback order. Publish the service to show changes to customers."
      footer={<>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={close}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => {
          if (draft) onChange(draft)
          close()
        }}>Apply gallery</button>
      </>}>
      <TimelineEditor slides={draft ?? []} aspectRatio={16 / 9} folder="service-studio/offerings"
        onChange={setDraft} onBusyChange={setBusy} />
    </Modal>
  </div>
}

function InspectorEmpty() {
  return <><div className="studio-inspector-heading"><span>Inspector</span><h2>Offering settings</h2></div><div className="studio-inspector-card"><span>Select an item</span><p>Choose a Category, Sub-service, Option Group, or Option to edit focused settings here.</p></div></>
}

function CategoryInspector({ category, uploading, upload, onChange, onDuplicate, onDelete }: { category: ServiceOfferingCategory; uploading: boolean; upload: (file: File, video: boolean, apply: (url: string) => void) => void; onChange: (value: ServiceOfferingCategory) => void; onDuplicate: () => void; onDelete: () => void }) {
  return <div className="inspector-form">
    <label className="field"><span>Title *</span><input value={category.title} maxLength={140} onChange={(event) => onChange({ ...category, title: event.target.value })} /></label>
    <label className="field"><span>Short Description</span><textarea rows={3} value={category.shortDescription} maxLength={320} onChange={(event) => onChange({ ...category, shortDescription: event.target.value })} /></label>
    <label className="field"><span>Internal Key</span><input value={category.internalKey} onChange={(event) => onChange({ ...category, internalKey: keyFrom(event.target.value, 'category') })} /></label>
    <label className="field"><span>Media type</span><select value={category.media.kind} onChange={(event) => onChange({ ...category, media: { ...category.media, kind: event.target.value as typeof category.media.kind, url: event.target.value === 'NONE' ? '' : category.media.url } })}><option value="NONE">No media</option><option value="IMAGE">Banner image</option><option value="VIDEO">Video</option></select></label>
    {category.media.kind !== 'NONE' ? <div className="inspector-media-preview">{category.media.url ? category.media.kind === 'VIDEO' ? <video src={category.media.url} controls /> : <img src={category.media.url} alt="Category media" /> : <ImageIcon size={26} />}<MediaUpload accept={category.media.kind === 'VIDEO' ? 'video/*' : 'image/*'} label={category.media.url ? 'Replace' : 'Upload'} busy={uploading} onFile={(file) => void upload(file, category.media.kind === 'VIDEO', (url) => onChange({ ...category, media: { ...category.media, url } }))} onExisting={(url) => onChange({ ...category, media: { ...category.media, url } })} /></div> : null}
    <label className="studio-check"><input type="checkbox" checked={category.display.showHeading} onChange={(event) => onChange({ ...category, display: { ...category.display, showHeading: event.target.checked } })} /> Show heading</label>
    <label className="studio-check"><input type="checkbox" checked={category.display.showDescription} onChange={(event) => onChange({ ...category, display: { ...category.display, showDescription: event.target.checked } })} /> Show description</label>
    <div className="inspector-danger-row"><button className="btn btn-ghost btn-sm" type="button" onClick={onDuplicate}><Copy size={14} /> Duplicate</button><button className="btn btn-danger btn-sm" type="button" onClick={onDelete}><Trash2 size={15} /> Delete</button></div>
  </div>
}

function SubServiceInspector({ value, sub, tab, setTab, uploading, upload, onSelect, onDuplicate, onChange, onDelete }: { value: ServiceOfferingsSection; sub: ServiceSubService; tab: string; setTab: (tab: 'general' | 'pricing' | 'selection' | 'options' | 'details') => void; uploading: boolean; upload: (file: File, video: boolean, apply: (url: string) => void) => void; onSelect: Props['onSelect']; onDuplicate: () => void; onChange: (value: ServiceSubService) => void; onDelete: () => void }) {
  const [selectedDetailBlock, setSelectedDetailBlock] = useState<string | null>(sub.details.contentBlocks?.[0]?.id || null)
  function addGroup() { const group = makeGroup(sub.optionGroups.length + 1); onChange({ ...sub, optionGroups: [...sub.optionGroups, group] }); onSelect({ type: 'group', id: group.id }) }
  return <div className="inspector-form">
    <div className="inspector-tabs" role="tablist">{(['general', 'pricing', 'selection', 'options', 'details'] as const).map((item) => <button type="button" className={tab === item ? 'is-active' : ''} key={item} onClick={() => setTab(item)}>{item}</button>)}</div>
    {tab === 'general' ? <><label className="field"><span>Title *</span><input value={sub.title} onChange={(event) => onChange({ ...sub, title: event.target.value })} /></label><label className="field"><span>Short Description</span><textarea rows={3} value={sub.shortDescription} onChange={(event) => onChange({ ...sub, shortDescription: event.target.value })} /></label><label className="field"><span>Internal Key</span><input value={sub.internalKey} onChange={(event) => onChange({ ...sub, internalKey: keyFrom(event.target.value, 'sub-service') })} /></label><label className="field"><span>Customer card media</span><select value={sub.media.layout} onChange={(event) => onChange({ ...sub, media: { ...sub.media, layout: event.target.value as typeof sub.media.layout, url: event.target.value === 'NONE' ? '' : sub.media.url } })}><option value="NONE">No image</option><option value="SQUARE">Square image</option><option value="BANNER_4_3">4:3 banner</option></select></label>{sub.media.layout !== 'NONE' ? <div className={`inspector-media-preview is-${sub.media.layout.toLowerCase()}`}>{sub.media.url ? <img src={sub.media.url} alt="Sub-service media" /> : <ImageIcon size={26} />}<MediaUpload label={sub.media.url ? 'Replace' : 'Upload'} busy={uploading} onFile={(file) => void upload(file, false, (url) => onChange({ ...sub, media: { ...sub.media, url } }))} onExisting={(url) => onChange({ ...sub, media: { ...sub.media, url } })} /></div> : <p className="inspector-warning">No image is valid; the customer card will use the text-only layout.</p>}</> : null}
    {tab === 'pricing' ? <PricingFields value={sub} onChange={onChange} /> : null}
    {tab === 'selection' ? <label className="studio-check"><input type="checkbox" checked={sub.selection.allowDeselect} onChange={(event) => onChange({ ...sub, selection: { allowDeselect: event.target.checked } })} /> Customer can remove this selection</label> : null}
    {tab === 'options' ? <><button className="btn btn-primary btn-sm" type="button" onClick={addGroup}><Plus size={14} /> Add Option Group</button><div className="inspector-entity-list">{sub.optionGroups.map((group) => <button type="button" key={group.id} onClick={() => onSelect({ type: 'group', id: group.id })}><span><strong>{group.title}</strong><small>{group.options.length} Options · {group.selection.type === 'SINGLE' ? 'Choose one' : 'Choose multiple'}</small></span>›</button>)}</div></> : null}
    {tab === 'details' ? <>
      <label className="field"><span>Detail title</span><input value={sub.details.title} onChange={(event) => onChange({ ...sub, details: { ...sub.details, title: event.target.value } })} /></label>
      <label className="field"><span>Detail description</span><textarea rows={5} value={sub.details.shortDescription} onChange={(event) => onChange({ ...sub, details: { ...sub.details, shortDescription: event.target.value } })} /></label>
      <DetailGallery key={sub.id} slides={sub.details.gallery} onChange={gallery => onChange({ ...sub, details: { ...sub.details, gallery } })} />
      {sub.details.gallery?.length
        ? <TimelinePreview slides={sub.details.gallery} aspectRatio={16 / 9} />
        : <details className="service-legacy-cover">
            <summary>{sub.details.heroMediaUrl ? 'Current cover image · 4:3' : 'Use a single 4:3 cover instead'}</summary>
            <div className="inspector-media-preview">
              {sub.details.heroMediaUrl && <img src={sub.details.heroMediaUrl} alt="Detail hero" />}
              <MediaUpload label={sub.details.heroMediaUrl ? 'Replace cover' : 'Upload cover'} busy={uploading}
                onFile={file => void upload(file, false, heroMediaUrl => onChange({ ...sub, details: { ...sub.details, heroMediaUrl } }))}
                onExisting={heroMediaUrl => onChange({ ...sub, details: { ...sub.details, heroMediaUrl } })} />
              {sub.details.heroMediaUrl && <button type="button" className="btn btn-ghost btn-sm"
                onClick={() => onChange({ ...sub, details: { ...sub.details, heroMediaUrl: '' } })}>Remove cover</button>}
            </div>
          </details>}
      <label className="studio-check"><input type="checkbox" checked={sub.details.showViewDetails} onChange={(event) => onChange({ ...sub, details: { ...sub.details, showViewDetails: event.target.checked } })} /> Show “View details”</label>
      <ContentBlockList title="Detail Content" blocks={sub.details.contentBlocks || []} selectedId={selectedDetailBlock} onSelect={setSelectedDetailBlock} onChange={(blocks) => onChange({ ...sub, details: { ...sub.details, contentBlocks: blocks } })} />
      <ContentBlockInspector block={(sub.details.contentBlocks || []).find((block) => block.id === selectedDetailBlock) || null} onChange={(block) => onChange({ ...sub, details: { ...sub.details, contentBlocks: (sub.details.contentBlocks || []).map((item) => item.id === block.id ? block : item) } })} />
    </> : null}
    <div className="inspector-danger-row"><button className="btn btn-ghost btn-sm" type="button" onClick={onDuplicate}><Copy size={14} /> Duplicate</button><button className="btn btn-danger btn-sm" type="button" onClick={onDelete}><Trash2 size={14} /> Delete</button></div>
    <p className="sr-only">{value.categories.length} Categories available</p>
  </div>
}

function PricingFields({ value, onChange }: { value: ServiceSubService; onChange: (value: ServiceSubService) => void }) {
  return <><label className="field"><span>Price mode</span><select value={value.pricing.mode} onChange={(event) => onChange({ ...value, pricing: { ...value.pricing, mode: event.target.value as typeof value.pricing.mode, ...(!['FIXED', 'STARTING_FROM'].includes(event.target.value) ? { amountMinor: 0, regularAmountMinor: null } : {}) } })}><option value="NONE">No configured price</option><option value="FIXED">Fixed</option><option value="STARTING_FROM">Starting from</option><option value="OPTION_BASED">Option-based</option><option value="INSPECTION">Inspection pricing</option></select></label>{['FIXED', 'STARTING_FROM'].includes(value.pricing.mode) ? <><label className="field"><span>Actual price (₹)</span><input type="number" min={0} step="0.01" value={value.pricing.amountMinor / 100} onChange={(event) => onChange({ ...value, pricing: { ...value.pricing, amountMinor: amountFromInput(event.target.value) } })} /></label><label className="field"><span>Regular price (₹)</span><input type="number" min={value.pricing.amountMinor / 100} step="0.01" placeholder="Optional" value={value.pricing.regularAmountMinor == null ? '' : value.pricing.regularAmountMinor / 100} onChange={(event) => onChange({ ...value, pricing: { ...value.pricing, regularAmountMinor: event.target.value === '' ? null : amountFromInput(event.target.value) } })} /><small>Display-only; actual price drives totals.</small></label></> : null}</>
}

function GroupInspector({ value, group, sub, onSelect, onDuplicate, onReorder, onChange, onDelete }: { value: ServiceOfferingsSection; group: ServiceOptionGroup; sub: ServiceSubService; onSelect: Props['onSelect']; onDuplicate: () => void; onReorder: (targetId: string) => void; onChange: (value: ServiceOptionGroup) => void; onDelete: () => void }) {
  function addOption() { const option = makeOption(group.options.length + 1); onChange({ ...group, options: [...group.options, option] }); onSelect({ type: 'option', id: option.id }) }
  const precedingGroups = sub.optionGroups.slice(0, sub.optionGroups.findIndex((item) => item.id === group.id))
  const position = sub.optionGroups.findIndex((item) => item.id === group.id)
  return <div className="inspector-form"><label className="field"><span>Title *</span><input value={group.title} onChange={(event) => onChange({ ...group, title: event.target.value })} /></label><label className="field"><span>Description</span><textarea rows={2} value={group.shortDescription} onChange={(event) => onChange({ ...group, shortDescription: event.target.value })} /></label><div className="inspector-order-row"><span>Display order</span><button type="button" disabled={position <= 0} onClick={() => onReorder(sub.optionGroups[position - 1].id)} aria-label="Move Option Group up"><ArrowUp size={14} /></button><button type="button" disabled={position < 0 || position >= sub.optionGroups.length - 1} onClick={() => onReorder(sub.optionGroups[position + 1].id)} aria-label="Move Option Group down"><ArrowDown size={14} /></button></div><label className="field"><span>Selection type</span><select value={group.selection.type} onChange={(event) => onChange({ ...group, selection: { ...group.selection, type: event.target.value as 'SINGLE' | 'MULTIPLE', maxSelections: event.target.value === 'SINGLE' ? 1 : group.selection.maxSelections } })}><option value="SINGLE">Choose one</option><option value="MULTIPLE">Choose multiple</option></select></label><label className="studio-check"><input type="checkbox" checked={group.selection.required} onChange={(event) => onChange({ ...group, selection: { ...group.selection, required: event.target.checked, minSelections: event.target.checked ? Math.max(1, group.selection.minSelections) : 0 } })} /> Required</label><div className="studio-form-grid two-col"><label className="field"><span>Min</span><input type="number" min={0} value={group.selection.minSelections} onChange={(event) => onChange({ ...group, selection: { ...group.selection, minSelections: Number(event.target.value) } })} /></label><label className="field"><span>Max</span><input type="number" min={0} disabled={group.selection.type === 'SINGLE'} value={group.selection.maxSelections ?? ''} onChange={(event) => onChange({ ...group, selection: { ...group.selection, maxSelections: event.target.value === '' ? null : Number(event.target.value) } })} /></label></div><label className="field"><span>Display style</span><select value={group.displayStyle} onChange={(event) => onChange({ ...group, displayStyle: event.target.value as typeof group.displayStyle })}><option value="LIST">List</option><option value="GRID">Grid</option><option value="HORIZONTAL">Horizontal cards</option></select></label><label className="field"><span>Visibility</span><select value={group.visibility.mode} onChange={(event) => onChange({ ...group, visibility: { ...group.visibility, mode: event.target.value as 'ALWAYS' | 'CONDITIONAL', conditions: event.target.value === 'ALWAYS' ? [] : group.visibility.conditions } })}><option value="ALWAYS">Always visible</option><option value="CONDITIONAL">Conditional</option></select></label>{group.visibility.mode === 'CONDITIONAL' ? <ConditionEditor preceding={precedingGroups} group={group} onChange={onChange} /> : null}<button className="btn btn-primary btn-sm" type="button" onClick={addOption}><Plus size={14} /> Add Option</button><div className="inspector-entity-list">{group.options.map((option) => <button type="button" key={option.id} onClick={() => onSelect({ type: 'option', id: option.id })}><span><strong>{option.title}</strong><small>{option.priceEffect.type}</small></span>›</button>)}</div><div className="inspector-danger-row"><button className="btn btn-ghost btn-sm" type="button" onClick={onDuplicate}><Copy size={14} /> Duplicate</button><button className="btn btn-danger btn-sm" type="button" onClick={onDelete}><Trash2 size={14} /> Delete</button></div><p className="sr-only">{value.categories.length} Categories available</p></div>
}

function ConditionEditor({ preceding, group, onChange }: { preceding: ServiceOptionGroup[]; group: ServiceOptionGroup; onChange: (value: ServiceOptionGroup) => void }) {
  const condition = group.visibility.conditions[0]
  const source = preceding.find((item) => item.id === condition?.groupId) || preceding[0]
  return <div className="condition-builder"><label className="field"><span>Show when group</span><select value={source?.id || ''} onChange={(event) => { const nextSource = preceding.find((item) => item.id === event.target.value); onChange({ ...group, visibility: { ...group.visibility, conditions: nextSource ? [{ id: condition?.id || studioId(), groupId: nextSource.id, operator: 'EQUALS', optionId: nextSource.options[0]?.id || '' }] : [] } }) }}><option value="">Select earlier group</option>{preceding.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label><label className="field"><span>Option equals</span><select value={condition?.optionId || ''} disabled={!source} onChange={(event) => onChange({ ...group, visibility: { ...group.visibility, conditions: source ? [{ id: condition?.id || studioId(), groupId: source.id, operator: 'EQUALS', optionId: event.target.value }] : [] } })}><option value="">Select Option</option>{source?.options.map((option) => <option value={option.id} key={option.id}>{option.title}</option>)}</select></label>{preceding.length === 0 ? <p>Conditional visibility needs an earlier Option Group.</p> : null}</div>
}

function OptionInspector({ option, parentImage, group, allowSetPrice, uploading, upload, onDuplicate, onReorder, onChange, onDelete }: { option: ServiceOption; parentImage: string; group: ServiceOptionGroup; allowSetPrice: boolean; uploading: boolean; upload: (file: File, video: boolean, apply: (url: string) => void) => void; onDuplicate: () => void; onReorder: (targetId: string) => void; onChange: (value: ServiceOption) => void; onDelete: () => void }) {
  const position = group.options.findIndex(item => item.id === option.id)
  const [section, setSection] = useState<'Service' | 'Pricing' | 'Content'>('Service')
  const [preview, setPreview] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const blocks = option.contentBlocks || []
  const active = blocks.find(block => block.id === selected)
  const ratio = option.imageAspectRatio || '1:1'
  const photo = option.thumbnailUrl || parentImage
  const badgeColor = option.badgeColor || '#1455d9'
  const [r, g, b] = [1, 3, 5].map(start => {
    const channel = parseInt(badgeColor.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  const badgeInk = .2126 * r + .7152 * g + .0722 * b > .179 ? '#000' : '#fff'
  const ribbon = option.badge?.trim() && <span className="final-ribbon" style={{ backgroundColor: badgeColor, color: badgeInk }}>{option.badge}</span>
  const price = option.priceEffect
  const mrp = price.regularAmountMinor
  const invalid = mrp != null && mrp < price.amountMinor
  const discount = mrp && mrp > price.amountMinor ? Math.round((mrp - price.amountMinor) * 100 / mrp) : 0
  const money = (minor: number) => '₹' + (minor / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })
  const patch = (value: Partial<ServiceOption>) => onChange({ ...option, ...value })
  const setImage = (thumbnailUrl: string) => patch({ thumbnailUrl, contentStyle: 'IMAGE_TEXT' })
  const priceView = <div className="final-price">
    <strong>{price.type === 'INCLUDED' ? 'Included' : (price.type === 'ADD' ? '+' : '') + money(price.amountMinor)}</strong>
    {mrp != null && mrp > price.amountMinor && <s>{money(mrp)}</s>}
    {discount > 0 && <b>{discount}% OFF</b>}
  </div>
  return <div className="inspector-form final-editor">
    <button type="button" className="btn btn-ghost" onClick={() => setPreview(true)}>Preview final service</button>
    <div className="final-tabs">
      {(['Service', 'Pricing', 'Content'] as const).map(tab => <button key={tab} type="button" aria-pressed={tab === section} onClick={() => setSection(tab)}>
        {tab}{tab === 'Content' && blocks.length ? ' · ' + blocks.length : ''}{tab === 'Pricing' && invalid ? ' !' : ''}
      </button>)}
    </div>
    {section === 'Service' && <>
      <label className="field"><span>Service name *</span><input required value={option.title} maxLength={140} onChange={e => patch({ title: e.target.value })} /></label>
      <label className="field"><span>Image layout</span>
        <select value={ratio} onChange={e => patch({ imageAspectRatio: e.target.value as ServiceOption['imageAspectRatio'] })}>
          <option value="1:1">1:1 · Square, beside text</option>
          <option value="4:3">4:3 · Landscape, above text</option>
        </select>
      </label>
      <div className="inspector-media-preview">
        {photo ? <img style={{ aspectRatio: ratio.replace(':','/'), objectFit: 'contain', height: 132 }} src={photo} alt="Service option" /> : <ImageIcon size={28} />}
        <MediaUpload label={option.thumbnailUrl ? 'Replace image' : 'Upload image'} busy={uploading} onFile={file => upload(file, false, setImage)} onExisting={setImage} />
        <small>{ratio === '1:1' ? 'Square · 800 × 800 px' : 'Landscape · 1200 × 900 px'}</small>
        <small>Discovery cards use a 1:1 frame · 800 × 800 px. Keep the subject centered.</small>
        {option.thumbnailUrl ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => setImage('')}>Remove image</button> : photo && <small>Using sub-service image</small>}
      </div>
      <DetailGallery slides={option.gallery} onChange={gallery => patch({ gallery })} />
      <label className="field"><span>Short description</span><textarea rows={3} maxLength={240} value={option.shortDescription} onChange={e => patch({ shortDescription: e.target.value })} /></label>
      <label className="field"><span>Detailed description</span><textarea rows={5} maxLength={4000} value={option.detailedDescription || ''} onChange={e => patch({ detailedDescription: e.target.value })} /></label>
      <label className="field">
        <span>Maximum quantity per booking</span>
        <select value={option.maxQuantity ?? ''} onChange={e => patch({ maxQuantity: e.target.value ? Number(e.target.value) : undefined })}>
          <option value="">Default (99 per configuration)</option>
          {Array.from({ length: 99 }, (_, i) => <option key={i+1} value={i+1}>{i+1}</option>)}
        </select>
        <small>Applies to this option across all configurations in one booking.</small>
      </label>
      <div className="final-badge-fields">
        <label className="field"><span>Badge</span><input value={option.badge} maxLength={40} placeholder="Popular" onChange={e => patch({ badge: e.target.value })} /></label>
        <label className="field"><span>Colour</span>
          <input type="color" aria-label="Badge colour" value={badgeColor} onChange={e => patch({ badgeColor: e.target.value })} />
        </label>
      </div>
      {ribbon}
      <div className="inspector-order-row"><span>Display order</span>
        <button type="button" disabled={position <= 0} onClick={() => onReorder(group.options[position - 1].id)} aria-label="Move Option up"><ArrowUp size={14} /></button>
        <button type="button" disabled={position < 0 || position >= group.options.length - 1} onClick={() => onReorder(group.options[position + 1].id)} aria-label="Move Option down"><ArrowDown size={14} /></button>
      </div>
      <details><summary>Advanced settings</summary>
        <label className="field"><span>Internal key</span><input value={option.internalKey} onChange={e => patch({ internalKey: keyFrom(e.target.value, 'option') })} /></label>
        <label className="field"><span>Legacy content style</span><select value={option.contentStyle} onChange={e => patch({ contentStyle: e.target.value as ServiceOption['contentStyle'] })}><option value="TEXT">Text</option><option value="IMAGE">Image</option><option value="IMAGE_TEXT">Image + text</option></select></label>
      </details>
      <div className="inspector-danger-row"><button className="btn btn-ghost btn-sm" type="button" onClick={onDuplicate}><Copy size={14} /> Duplicate</button><button className="btn btn-danger btn-sm" type="button" onClick={onDelete}><Trash2 size={14} /> Delete</button></div>
    </>}
    {section === 'Pricing' && <>
      <label className="field"><span>Price effect</span>
        <select value={price.type} onChange={e => patch({ priceEffect: { ...price, type: e.target.value as typeof price.type, ...(e.target.value === 'INCLUDED' ? { amountMinor: 0, regularAmountMinor: null } : {}) } })}>
          <option value="SET" disabled={!allowSetPrice}>Set selling price</option>
          <option value="ADD">Add to base price</option>
          <option value="INCLUDED">Included in base price</option>
        </select>
        {!allowSetPrice && <small>To set a standalone price, choose option-based pricing on the sub-service.</small>}
      </label>
      {price.type !== 'INCLUDED' && <>
        <label className="field"><span>Selling price (₹)</span><input type="number" min={0} step="0.01" aria-invalid={invalid} value={price.amountMinor / 100} onChange={e => patch({ priceEffect: { ...price, amountMinor: amountFromInput(e.target.value) } })} /></label>
        <label className="field"><span>MRP (₹)</span><input type="number" min={price.amountMinor / 100} step="0.01" aria-invalid={invalid} placeholder="Optional" value={mrp == null ? '' : mrp / 100} onChange={e => patch({ priceEffect: { ...price, regularAmountMinor: e.target.value === '' ? null : amountFromInput(e.target.value) } })} /></label>
      </>}
      {invalid ? <p className="inspector-warning" role="alert">Selling price cannot exceed MRP. Correct the amounts to save.</p> : priceView}
    </>}
    {section === 'Content' && <>
      <ContentBlockList title="Service details" blocks={blocks} selectedId={selected} onSelect={setSelected} onChange={contentBlocks => patch({ contentBlocks })} />
      {active && <ContentBlockInspector key={active.id} block={active} onChange={updated => patch({ contentBlocks: blocks.map(item => item.id === updated.id ? updated : item) })} />}
    </>}
    <Modal open={preview} onClose={() => setPreview(false)} title="Final service preview" size="sm">
      <article className="final-preview">
        {!!option.gallery?.length && <TimelinePreview slides={option.gallery} aspectRatio={16 / 9} />}
        <div className={ratio === '1:1' ? 'final-square' : 'final-wide'}>
          {photo && !option.gallery?.length && <div className="final-photo"><img src={photo} alt={option.title} />{ribbon}</div>}
          <div>{(!photo || !!option.gallery?.length) && ribbon}<h3>{option.title}</h3>{option.maxQuantity && <small>Max {option.maxQuantity} per booking</small>}
            {option.shortDescription && <p>{option.shortDescription}</p>}
            {invalid ? <p>Check selling price and MRP</p> : priceView}
          </div>
        </div>
        {option.detailedDescription && <p>{option.detailedDescription}</p>}
        {blocks.map(block => <PreviewBlock key={block.id} block={block} />)}
        <button type="button" disabled className="btn btn-primary">+ Add</button>
      </article>
    </Modal>
  </div>
}
