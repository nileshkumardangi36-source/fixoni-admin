import { AlertTriangle, CalendarClock, Check, ChevronRight, ClipboardList, GripVertical, Image as ImageIcon, MapPin, Plus, Settings2, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { ServiceBookingInputField, ServiceJobBriefBlock, ServiceJobBriefSection, ServiceStudioSections } from '../../../types'

const SYSTEM_BLOCKS: Array<[ServiceJobBriefBlock['type'], string, ServiceJobBriefBlock['condition']]> = [
  ['JOB_SUMMARY', 'Job summary', 'ALWAYS'], ['SELECTED_SERVICES', 'Services requested', 'HAS_SERVICES'],
  ['SELECTED_OPTIONS', 'Selected options', 'HAS_OPTIONS'], ['CUSTOMER_REQUIREMENTS', 'Customer requirements', 'HAS_ANSWERS'],
  ['CUSTOMER_NOTE', 'Customer note', 'HAS_NOTE'],
  ['CUSTOMER_MEDIA', 'Customer media', 'HAS_MEDIA'], ['APPOINTMENT', 'Appointment', 'IS_SCHEDULED'],
  ['LOCATION', 'Service location', 'LOCATION_BASED'], ['CUSTOMER_CONTACT', 'Customer', 'ALWAYS'],
  ['PRICING_SUMMARY', 'Pricing summary', 'ALWAYS'], ['WORKFLOW_STATUS', 'Current status', 'ALWAYS'],
]

const CUSTOM_BLOCKS: Array<[ServiceJobBriefBlock['type'], string]> = [
  ['HEADING_DESCRIPTION', 'Heading + Description'], ['CHECKLIST', 'Checklist'], ['IMPORTANT_NOTE', 'Important Note'],
  ['INSTRUCTION_LIST', 'Instruction List'], ['ATTENTION_CARD', 'Warning / Attention Card'],
]

function block(type: ServiceJobBriefBlock['type'], title: string, condition: ServiceJobBriefBlock['condition'] = 'ALWAYS'): ServiceJobBriefBlock {
  return { id: `${type.toLowerCase()}_${Date.now().toString(36)}`, type, title, description: '', visible: true, required: false, condition, fieldIds: [], items: [], tone: type === 'ATTENTION_CARD' ? 'WARNING' : 'INFO' }
}

export function standardJobBrief(): ServiceJobBriefSection {
  return { schemaVersion: 1, configured: true, sections: [
    block('JOB_SUMMARY', 'Job summary'), block('SELECTED_SERVICES', 'Services requested', 'HAS_SERVICES'),
    block('SELECTED_OPTIONS', 'Selected options', 'HAS_OPTIONS'), block('CUSTOMER_REQUIREMENTS', 'Customer requirements', 'HAS_ANSWERS'),
    block('CUSTOMER_NOTE', 'Important instructions', 'HAS_NOTE'),
    block('CUSTOMER_MEDIA', 'Customer media', 'HAS_MEDIA'), block('APPOINTMENT', 'Appointment', 'IS_SCHEDULED'),
    block('LOCATION', 'Service location', 'LOCATION_BASED'),
  ] }
}

function iconFor(type: ServiceJobBriefBlock['type']) {
  if (type === 'LOCATION') return MapPin
  if (type === 'APPOINTMENT') return CalendarClock
  if (type === 'CUSTOMER_MEDIA') return ImageIcon
  if (type === 'CUSTOMER_CONTACT') return UserRound
  if (type === 'ATTENTION_CARD' || type === 'IMPORTANT_NOTE') return AlertTriangle
  if (type === 'JOB_SUMMARY') return ClipboardList
  return Settings2
}

export function ProviderJobBriefBuilder({ value, selectedId, onSelect, onChange }: { value: ServiceJobBriefSection; selectedId: string | null; onSelect: (id: string | null) => void; onChange: (value: ServiceJobBriefSection) => void }) {
  const [picker, setPicker] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  if (!value.configured) return <>
    <div className="studio-editor-heading"><div><span>Provider Experience</span><h2>Provider Job Brief</h2></div><p>Compose a read-only operational view from the immutable Booking Specification.</p></div>
    <section className="studio-section studio-workflow-empty"><ClipboardList size={30} /><h3>No Provider Job Brief configured</h3><p>Start with a recommended, Provider-safe structure. It changes this Draft only.</p><button className="btn btn-primary" type="button" onClick={() => { const next = standardJobBrief(); onChange(next); onSelect(next.sections[0]?.id || null) }}>Use Standard Job Brief</button></section>
  </>
  function add(type: ServiceJobBriefBlock['type'], title: string, condition: ServiceJobBriefBlock['condition'] = 'ALWAYS') {
    const next = block(type, title, condition); onChange({ ...value, sections: [...value.sections, next] }); onSelect(next.id); setPicker(false)
  }
  function drop(targetId: string) {
    if (!dragId || dragId === targetId) return
    const items = [...value.sections]; const from = items.findIndex((item) => item.id === dragId); const to = items.findIndex((item) => item.id === targetId)
    if (from < 0 || to < 0) return
    const [moved] = items.splice(from, 1); items.splice(to, 0, moved); onChange({ ...value, sections: items }); setDragId(null)
  }
  function moveByKeyboard(itemId: string, offset: -1 | 1) {
    const items = [...value.sections]; const from = items.findIndex((item) => item.id === itemId); const to = from + offset
    if (from < 0 || to < 0 || to >= items.length) return
    const [moved] = items.splice(from, 1); items.splice(to, 0, moved); onChange({ ...value, sections: items }); onSelect(itemId)
  }
  return <>
    <div className="studio-editor-heading"><div><span>Provider Experience</span><h2>Provider Job Brief</h2></div><p>Operational sections only. Values are projected by the backend from each Booking's pinned version.</p></div>
    <div className="job-brief-builder">
      <section className="job-brief-structure"><div className="job-brief-toolbar"><div><strong>Job Brief Structure</strong><small>{value.sections.length} sections · empty sections collapse</small></div><button className="btn btn-primary btn-sm" type="button" onClick={() => setPicker((open) => !open)}><Plus size={15} /> Add Section</button></div>
        {picker ? <div className="job-brief-picker"><span>System sections</span>{SYSTEM_BLOCKS.filter(([type]) => !value.sections.some((item) => item.type === type)).map(([type, title, condition]) => <button type="button" key={type} onClick={() => add(type, title, condition)}>{title}<Plus size={14} /></button>)}<span>Custom instructions</span>{CUSTOM_BLOCKS.map(([type, title]) => <button type="button" key={type} onClick={() => add(type, title)}>{title}<Plus size={14} /></button>)}</div> : null}
        <div className="job-brief-list">{value.sections.map((item) => { const Icon = iconFor(item.type); return <button draggable type="button" key={item.id} title="Drag or press Alt + Arrow Up/Down to reorder" className={`job-brief-row ${selectedId === item.id ? 'is-selected' : ''} ${item.visible ? '' : 'is-hidden'}`} onDragStart={() => setDragId(item.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => drop(item.id)} onKeyDown={(event) => { if (!event.altKey || !['ArrowUp','ArrowDown'].includes(event.key)) return; event.preventDefault(); moveByKeyboard(item.id, event.key === 'ArrowUp' ? -1 : 1) }} onClick={() => onSelect(item.id)}><GripVertical size={16} /><span className="job-brief-row-icon"><Icon size={17} /></span><span><strong>{item.title}</strong><small>{SYSTEM_BLOCKS.some(([type]) => type === item.type) ? 'System data' : 'Provider instruction'} · {item.visible ? 'Visible' : 'Hidden'}</small></span><ChevronRight size={16} /></button>})}</div>
      </section>
      <ProviderBriefPhone sections={value.sections} mode="HOME_VISIT" />
    </div>
  </>
}

export function ProviderJobBriefInspector({ value, fields, onChange, onDelete }: { value: ServiceJobBriefBlock | null; fields: ServiceBookingInputField[]; onChange: (value: ServiceJobBriefBlock) => void; onDelete: () => void }) {
  if (!value) return <><div className="studio-inspector-heading"><span>Inspector</span><h2>Job Brief</h2></div><div className="studio-inspector-card"><span>Select a section</span><p>Choose one section to configure its Provider-facing presentation.</p></div></>
  const custom = CUSTOM_BLOCKS.some(([type]) => type === value.type)
  const selectedFields = value.fieldIds.length ? new Set(value.fieldIds) : new Set(fields.map((field) => field.id))
  const patch = (next: Partial<ServiceJobBriefBlock>) => onChange({ ...value, ...next })
  return <><div className="studio-inspector-heading"><span>Inspector</span><h2>Section Settings</h2></div>
    <label className="studio-mini-toggle"><span><strong>Visible to Provider</strong><small>Backend still applies protected-field rules.</small></span><input type="checkbox" checked={value.visible} onChange={(event) => patch({ visible: event.target.checked })} /></label>
    <label className="field"><span>Section title</span><input value={value.title} maxLength={90} onChange={(event) => patch({ title: event.target.value })} /></label>
    <label className="field"><span>Show when</span><select value={value.condition} onChange={(event) => patch({ condition: event.target.value as ServiceJobBriefBlock['condition'] })}>{['ALWAYS','HAS_SERVICES','HAS_OPTIONS','HAS_ANSWERS','HAS_MEDIA','IS_SCHEDULED','LOCATION_BASED','LOCATION_FREE','HAS_NOTE'].map((item) => <option key={item} value={item}>{item.replaceAll('_', ' ').toLowerCase()}</option>)}</select></label>
    {value.type === 'CUSTOMER_REQUIREMENTS' ? <div className="job-brief-field-map"><strong>Booking Input visibility</strong><small>Only selected answer labels are projected. Protected fields remain unavailable.</small>{fields.filter((field) => !['SECTION','INFO','IMAGE_UPLOAD','VIDEO_UPLOAD'].includes(field.type)).map((field) => <label key={field.id}><input type="checkbox" checked={selectedFields.has(field.id)} onChange={(event) => { const next = new Set(selectedFields); event.target.checked ? next.add(field.id) : next.delete(field.id); patch({ fieldIds: [...next] }) }} /><span>{field.label || field.internalKey}<small>{field.type.replaceAll('_', ' ').toLowerCase()}</small></span></label>)}</div> : null}
    {custom ? <><label className="field"><span>Description</span><textarea rows={5} maxLength={1200} value={value.description} onChange={(event) => patch({ description: event.target.value })} /></label>{value.type !== 'HEADING_DESCRIPTION' ? <label className="field"><span>List items (one per line)</span><textarea rows={7} value={value.items.join('\n')} onChange={(event) => patch({ items: event.target.value.split('\n').slice(0, 30) })} /></label> : null}{['IMPORTANT_NOTE','ATTENTION_CARD'].includes(value.type) ? <label className="field"><span>Tone</span><select value={value.tone} onChange={(event) => patch({ tone: event.target.value as ServiceJobBriefBlock['tone'] })}><option value="INFO">Information</option><option value="WARNING">Warning</option><option value="CRITICAL">Critical</option></select></label> : null}</> : <div className="studio-inspector-card is-protected"><ShieldCheck size={15} /><span>System values come from the pinned Booking Specification and cannot be typed here.</span></div>}
    <button className="btn btn-danger btn-sm" type="button" onClick={onDelete}><Trash2 size={14} /> Delete Section</button>
  </>
}

export function ProviderExperiencePreview({ sections }: { sections: ServiceStudioSections }) {
  const [tab, setTab] = useState<'brief' | 'workflow' | 'tracking'>('brief')
  const [mode, setMode] = useState<'HOME_VISIT' | 'REMOTE'>('HOME_VISIT')
  return <><div className="studio-editor-heading"><div><span>Experience</span><h2>Provider Preview</h2></div><p>Draft Preview uses simulated information only—never production Customer data.</p></div><div className="provider-preview-controls"><div>{(['brief','workflow','tracking'] as const).map((item) => <button className={tab === item ? 'is-active' : ''} type="button" key={item} onClick={() => setTab(item)}>{item === 'brief' ? 'Job Brief' : item === 'workflow' ? 'Workflow / Actions' : 'Tracking'}</button>)}</div><select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}><option value="HOME_VISIT">Home Visit sample</option><option value="REMOTE">Remote sample</option></select></div><div className="provider-preview-stage"><div className="provider-preview-label"><span>Draft Preview</span><small>Sanitized sample data</small></div>{tab === 'brief' ? <ProviderBriefPhone sections={sections.jobBrief.configured ? sections.jobBrief.sections : standardJobBrief().sections} mode={mode} /> : <ProviderWorkflowPhone sections={sections} tab={tab} />}</div></>
}

function ProviderBriefPhone({ sections, mode }: { sections: ServiceJobBriefBlock[]; mode: 'HOME_VISIT' | 'REMOTE' }) {
  const visible = sections.filter((item) => item.visible && !(mode === 'REMOTE' && item.type === 'LOCATION') && !(mode === 'HOME_VISIT' && item.condition === 'LOCATION_FREE'))
  return <section className="provider-phone"><header><span>Job Brief</span><small>{mode === 'REMOTE' ? 'Video Editing' : 'AC Service'}</small></header><div className="provider-phone-scroll"><div className="provider-summary"><strong>{mode === 'REMOTE' ? 'Video Editing' : 'AC Service'}</strong><span>{mode === 'REMOTE' ? 'Short-form Editing + Color Grading' : 'AC Repair + Gas Refill'}</span><small>{mode === 'REMOTE' ? 'Remote / Online' : 'Home Visit · Today, 4:00 PM'}</small></div>{visible.map((item) => <PreviewBlock key={item.id} item={item} mode={mode} />)}</div></section>
}

function PreviewBlock({ item, mode }: { item: ServiceJobBriefBlock; mode: 'HOME_VISIT' | 'REMOTE' }) {
  if (item.type === 'JOB_SUMMARY') return null
  let body: ReactNode = <p>{item.description || 'Configured Provider instruction appears here.'}</p>
  if (item.type === 'SELECTED_SERVICES') body = <ul><li><Check size={13} /> {mode === 'REMOTE' ? 'Short-form Editing' : 'AC Repair'}</li><li><Check size={13} /> {mode === 'REMOTE' ? 'Color Grading' : 'Gas Refill & Check-up'}</li></ul>
  if (item.type === 'SELECTED_OPTIONS') body = <dl><div><dt>{mode === 'REMOTE' ? 'Aspect ratio' : 'AC Type'}</dt><dd>{mode === 'REMOTE' ? '9:16' : 'Split AC'}</dd></div><div><dt>{mode === 'REMOTE' ? 'Style' : 'Capacity'}</dt><dd>{mode === 'REMOTE' ? 'Fast-paced' : '1.5 Ton'}</dd></div></dl>
  if (item.type === 'CUSTOMER_REQUIREMENTS') body = <dl><div><dt>{mode === 'REMOTE' ? 'Video length' : 'Problem'}</dt><dd>{mode === 'REMOTE' ? '3 minutes' : 'Low cooling and unusual sound'}</dd></div><div><dt>Reference</dt><dd>{mode === 'REMOTE' ? 'Open secure link' : '4-year-old unit'}</dd></div></dl>
  if (item.type === 'CUSTOMER_NOTE') body = <p>{mode === 'REMOTE' ? 'Please preserve the original audio timing.' : 'Please call before arriving at the gate.'}</p>
  if (item.type === 'CUSTOMER_MEDIA') body = <div className="provider-preview-media"><span><ImageIcon size={18} /></span><span><ImageIcon size={18} /></span><span className="is-video">▶</span></div>
  if (item.type === 'APPOINTMENT') body = <p>{mode === 'REMOTE' ? 'Deadline · 7 Sep, 6:00 PM' : 'Mon, 7 Sep · 4:00 PM'}</p>
  if (item.type === 'LOCATION') body = <p>Home<br />123 ABC Road, Patna, Bihar</p>
  if (item.type === 'CUSTOMER_CONTACT') body = <p>Rahul · Contact available through controlled call action</p>
  if (item.items.length) body = <ul>{item.items.map((text, index) => <li key={index}><Check size={13} /> {text}</li>)}</ul>
  return <article className={`provider-preview-block tone-${item.tone.toLowerCase()}`}><h4>{item.title}</h4>{body}</article>
}

function ProviderWorkflowPhone({ sections, tab }: { sections: ServiceStudioSections; tab: 'workflow' | 'tracking' }) {
  const nodes = sections.workflow.nodes.slice(0, 7)
  return <section className="provider-phone"><header><span>{tab === 'workflow' ? 'Live progress' : 'Progress timeline'}</span><small>Draft</small></header><div className="provider-phone-scroll"><div className="provider-summary"><strong>{sections.basics.name || 'Service'}</strong><span>Current status · {nodes[1]?.title || 'Assigned'}</span></div><article className="provider-preview-block"><h4>{tab === 'workflow' ? 'Backend-authoritative actions' : 'Provider timeline'}</h4><div className="provider-preview-timeline">{nodes.map((node, index) => <div key={node.id}><span className={index < 2 ? 'is-done' : ''}>{index < 2 ? <Check size={11} /> : ''}</span><p><strong>{node.title}</strong><small>{sections.tracking.audiences.provider.find((stop) => stop.nodeId === node.id)?.description || 'Workflow milestone'}</small></p></div>)}</div></article>{tab === 'workflow' ? <button className="provider-preview-action" type="button">{sections.workflow.actions.find((action) => action.actor === 'PROVIDER' && action.kind === 'PRIMARY')?.label || 'No action required'}</button> : null}</div></section>
}
