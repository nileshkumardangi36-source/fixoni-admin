import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronDown, Eye, GitBranch, GripVertical, LockKeyhole, Plus, Route, ShieldCheck, TimerReset, Trash2, UserRoundCheck } from 'lucide-react'
import { fetchWorkflowTemplates, loadWorkflowTemplate, simulateStudioWorkflow } from '../../../api/serviceStudio'
import type { ServiceFulfillmentTemplate, ServiceTrackingSection, ServiceTrackingStop, ServiceWorkflowAction, ServiceWorkflowNode, ServiceWorkflowSection } from '../../../types'
import { Modal } from '../../ui/Modal'
import { showToast } from '../../Toast'

type WorkflowProps = {
  serviceId: string
  coverageMode: 'LOCATION_BASED' | 'LOCATION_FREE'
  fulfillmentTemplate?: ServiceFulfillmentTemplate
  value: ServiceWorkflowSection
  tracking: ServiceTrackingSection
  selectedNodeId: string | null
  onSelect: (id: string | null) => void
  onChange: (workflow: ServiceWorkflowSection, tracking?: ServiceTrackingSection) => void
}

const STEP_OPTIONS: Array<{ type: ServiceWorkflowNode['type']; actor: ServiceWorkflowNode['actor']; title: string; description: string }> = [
  { type: 'PROVIDER_ACTION', actor: 'PROVIDER', title: 'Provider Action', description: 'A controlled progression step owned by the assigned Provider.' },
  { type: 'CUSTOMER_ACTION', actor: 'CUSTOMER', title: 'Customer Action', description: 'A safe customer confirmation step.' },
  { type: 'WAITING', actor: 'SYSTEM', title: 'System / Waiting State', description: 'Pause progression while the platform waits for an authoritative event.' },
  { type: 'COMPLETION', actor: 'SYSTEM', title: 'Completion', description: 'A controlled terminal milestone.' },
]

function humanType(node: ServiceWorkflowNode) {
  if (node.type === 'PROVIDER_ACTION') return 'Service Provider'
  if (node.type === 'CUSTOMER_ACTION') return 'Customer'
  if (node.type === 'VERIFICATION') return 'Customer Verification'
  if (node.type === 'COMPLETION') return 'Terminal State'
  return 'System State'
}

function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}`
}

export function WorkflowBuilder(props: WorkflowProps) {
  const { serviceId, coverageMode, fulfillmentTemplate, value, tracking, selectedNodeId, onSelect, onChange } = props
  const [templateOpen, setTemplateOpen] = useState(false)
  const [stepOpen, setStepOpen] = useState(false)
  const [templates, setTemplates] = useState<Array<{ key: string; label: string; fulfillmentTemplate: ServiceFulfillmentTemplate }>>([])
  const [loadingTemplate, setLoadingTemplate] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewNode, setPreviewNode] = useState('')
  const [paymentReady, setPaymentReady] = useState(true)
  const [windowOpen, setWindowOpen] = useState(true)
  const [previewAudience, setPreviewAudience] = useState<'customer' | 'provider' | 'admin'>('provider')
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof simulateStudioWorkflow>>['data'] | null>(null)
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null)

  useEffect(() => {
    if (!templateOpen || templates.length) return
    void fetchWorkflowTemplates().then((result) => setTemplates(result.data.items)).catch((error) => showToast(error instanceof Error ? error.message : 'Could not load Workflow templates', 'error'))
  }, [templateOpen, templates.length])

  async function chooseTemplate(templateKey: string) {
    setLoadingTemplate(templateKey)
    try {
      const result = await loadWorkflowTemplate(serviceId, templateKey)
      onChange(result.data.workflow, result.data.tracking)
      onSelect(result.data.workflow.initialRuntimeNodeId)
      setPreviewNode(result.data.workflow.initialRuntimeNodeId)
      setTemplateOpen(false)
      showToast('Workflow template added to this Draft', 'success')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not initialize Workflow', 'error')
    } finally {
      setLoadingTemplate('')
    }
  }

  function addStep(option: (typeof STEP_OPTIONS)[number]) {
    const id = newId(option.type === 'COMPLETION' ? 'completed' : 'step')
    const next: ServiceWorkflowNode = { id, stableKey: id, title: option.title, type: option.type, actor: option.actor, domainStatus: option.type === 'COMPLETION' ? 'COMPLETED' : '' }
    onChange({ ...value, nodes: [...value.nodes, next], definitionVersion: value.definitionVersion + 1 })
    onSelect(id)
    setStepOpen(false)
  }

  function addVerification() {
    const source = value.nodes.find((item) => item.id === selectedNodeId)
    if (!source) {
      showToast('Select the Provider step that should request verification first', 'error')
      return
    }
    if (value.actions.some((item) => item.sourceNodeId === source.id && item.kind === 'PRIMARY')) {
      showToast('This step already has a primary progression action', 'error')
      return
    }
    const arrival = coverageMode === 'LOCATION_BASED' && source.domainStatus === 'REACHED_FOR_SERVICE'
    const completion = ['IN_PROGRESS', 'FINAL_DELIVERY'].includes(source.domainStatus)
    if (!arrival && !completion) {
      showToast('Verification can follow Arrived, In Progress or Final Delivery', 'error')
      return
    }
    const type: ServiceWorkflowNode['verificationType'] = arrival ? 'ARRIVAL' : 'COMPLETION'
    const target = value.nodes.find((item) => arrival ? item.domainStatus === 'ARRIVAL_VERIFIED' : item.type === 'COMPLETION')
    if (!target) {
      showToast(arrival ? 'Add an Arrival Verified step first' : 'Add a Completion step first', 'error')
      return
    }
    const id = newId(arrival ? 'arrival_verification' : 'completion_verification')
    const node: ServiceWorkflowNode = { id, stableKey: id, title: arrival ? 'Arrival Verification' : 'Completion Verification', type: 'VERIFICATION', actor: 'CUSTOMER', domainStatus: arrival ? 'AWAITING_ARRIVAL_CONFIRMATION' : 'AWAITING_COMPLETION_CONFIRMATION', verificationType: type }
    const suffix = Date.now().toString(36).toUpperCase()
    const actions: ServiceWorkflowAction[] = [
      { id: `action:request_${suffix.toLowerCase()}`, stableKey: `REQUEST_${type}_${suffix}`, runtimeKey: `REQUEST_${type}`, label: arrival ? 'Verify Arrival' : 'Request Completion', actor: 'PROVIDER', kind: 'PRIMARY', iconKey: 'check', sourceNodeId: source.id, targetNodeId: id, domainEvent: arrival ? 'REQUEST_ARRIVAL_VERIFICATION' : 'REQUEST_COMPLETION', conditions: [{ type: 'ASSIGNED_PROVIDER', value: true, locked: true }], verificationType: type, question: arrival ? 'Has the Service Provider reached your location?' : 'Has the requested service been completed?', positiveLabel: arrival ? 'Yes, Confirm' : 'Yes, Completed', negativeLabel: 'Not Yet' },
      { id: `action:confirm_${suffix.toLowerCase()}`, stableKey: `CONFIRM_${type}_${suffix}`, runtimeKey: `CONFIRM_${type}`, label: arrival ? 'Yes, Confirm' : 'Yes, Completed', actor: 'CUSTOMER', kind: 'PRIMARY', iconKey: 'check', sourceNodeId: id, targetNodeId: target.id, domainEvent: arrival ? 'CONFIRM_ARRIVAL' : 'CONFIRM_COMPLETION', conditions: [], verificationType: type },
      { id: `action:decline_${suffix.toLowerCase()}`, stableKey: `DECLINE_${type}_${suffix}`, runtimeKey: `DECLINE_${type}`, label: 'Not Yet', actor: 'CUSTOMER', kind: 'UTILITY', iconKey: 'review', sourceNodeId: id, targetNodeId: source.id, domainEvent: arrival ? 'DECLINE_ARRIVAL' : 'DECLINE_COMPLETION', conditions: [], verificationType: type },
    ]
    const trackingStop = (audience: 'customer' | 'provider' | 'admin'): ServiceTrackingStop => ({ nodeId: id, visible: audience === 'admin', heading: node.title, description: audience === 'provider' ? 'Waiting for customer confirmation.' : audience === 'customer' ? 'Your confirmation is required.' : `${node.title} recorded by the platform.`, showTimestamp: true })
    const insertBeforeTarget = <T extends { nodeId: string },>(items: T[], item: T) => {
      const index = items.findIndex((entry) => entry.nodeId === target.id)
      const next = [...items]
      next.splice(index < 0 ? next.length : index, 0, item)
      return next
    }
    const nextTracking: ServiceTrackingSection = { ...tracking, configured: true, audiences: { customer: insertBeforeTarget(tracking.audiences.customer, trackingStop('customer')), provider: insertBeforeTarget(tracking.audiences.provider, trackingStop('provider')), admin: insertBeforeTarget(tracking.audiences.admin, trackingStop('admin')) } }
    const nodes = [...value.nodes]
    nodes.splice(Math.max(0, value.nodes.findIndex((item) => item.id === target.id)), 0, node)
    onChange({ ...value, nodes, actions: [...value.actions, ...actions], definitionVersion: value.definitionVersion + 1 }, nextTracking)
    onSelect(id)
  }

  async function runPreview() {
    const currentNodeId = previewNode || value.initialRuntimeNodeId || value.nodes[0]?.id
    if (!currentNodeId) return
    try {
      const result = await simulateStudioWorkflow(serviceId, { currentNodeId, actor: previewAudience === 'customer' ? 'CUSTOMER' : 'PROVIDER', audience: previewAudience, paymentReady, scheduledWindowOpen: windowOpen })
      setPreview(result.data)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Workflow preview failed', 'error')
    }
  }

  function validateOrder(nodes: ServiceWorkflowNode[]) {
    if (nodes[0]?.id !== value.initialNodeId) return 'The protected Workflow start must remain first.'
    const positions = new Map(nodes.map((item, index) => [item.id, index]))
    for (const action of value.actions.filter((item) => item.kind === 'PRIMARY')) {
      if ((positions.get(action.targetNodeId) ?? -1) <= (positions.get(action.sourceNodeId) ?? -1)) return `“${action.label}” must continue to a later step.`
    }
    return ''
  }

  function reorderNode(sourceId: string, targetIndex: number) {
    const sourceIndex = value.nodes.findIndex((item) => item.id === sourceId)
    if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= value.nodes.length || sourceIndex === targetIndex) return
    const nodes = [...value.nodes]
    const [moved] = nodes.splice(sourceIndex, 1)
    nodes.splice(targetIndex, 0, moved)
    const invalid = validateOrder(nodes)
    if (invalid) { showToast(invalid, 'error'); return }
    const order = new Map(nodes.map((item, index) => [item.id, index]))
    const audiences = Object.fromEntries(Object.entries(tracking.audiences).map(([audience, stops]) => [audience, [...stops].sort((a, b) => (order.get(a.nodeId) ?? 999) - (order.get(b.nodeId) ?? 999))])) as ServiceTrackingSection['audiences']
    onChange({ ...value, nodes, definitionVersion: value.definitionVersion + 1 }, { ...tracking, audiences })
    onSelect(sourceId)
    showToast(`“${moved.title}” moved to step ${targetIndex + 1}`, 'success')
  }

  if (!value.configured) {
    return <>
      <div className="studio-editor-heading workflow-heading"><div><span>Service Setup</span><h2>Workflow &amp; Actions</h2></div><p>Define backend-authoritative service progression after assignment.</p></div>
      <section className="studio-section studio-workflow-empty"><div className="studio-workflow-empty-icon"><Route size={28} /></div><h3>No Workflow configured</h3><p>Define how this service progresses after assignment. Start with a controlled Fixoni template.</p><button className="btn btn-primary" type="button" onClick={() => setTemplateOpen(true)}>Choose Template</button></section>
      <TemplateModal open={templateOpen} templates={templates} coverageMode={coverageMode} fulfillmentTemplate={fulfillmentTemplate} loading={loadingTemplate} onClose={() => setTemplateOpen(false)} onChoose={chooseTemplate} />
    </>
  }

  return <>
    <div className="studio-editor-heading workflow-heading"><div><span>Service Setup</span><h2>Workflow &amp; Actions</h2></div><p>Backend-authoritative actions and protected lifecycle transitions, versioned with this Service.</p></div>
    <div className="studio-workflow-toolbar"><div><strong>{value.name}</strong><span>{value.nodes.length} steps · Draft definition v{value.definitionVersion}</span></div><div><button className="btn btn-ghost btn-sm" type="button" onClick={() => setTemplateOpen(true)}>Initialize from Template</button><button className="btn btn-ghost btn-sm" type="button" onClick={() => setStepOpen(true)}><Plus size={15} /> Add Step</button><button className="btn btn-ghost btn-sm" type="button" onClick={addVerification}><GitBranch size={15} /> Add Verification</button><button className="btn btn-primary btn-sm" type="button" onClick={() => { setPreviewNode(selectedNodeId || value.initialRuntimeNodeId); setPreviewOpen(true); setPreview(null) }}><Eye size={15} /> Preview Workflow</button></div></div>
    <section className="studio-workflow-list" aria-label="Workflow steps">
      {value.nodes.map((node, index) => {
        const primary = value.actions.find((item) => item.sourceNodeId === node.id && item.kind === 'PRIMARY')
        const customerStop = tracking.audiences.customer.find((item) => item.nodeId === node.id)
        return <div className={`studio-workflow-step-wrap ${draggedNodeId === node.id ? 'is-dragging' : ''}`} key={node.id} draggable onDragStart={(event) => { setDraggedNodeId(node.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', node.id) }} onDragEnd={() => setDraggedNodeId(null)} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move' }} onDrop={(event) => { event.preventDefault(); const sourceId = event.dataTransfer.getData('text/plain') || draggedNodeId; setDraggedNodeId(null); if (sourceId) reorderNode(sourceId, index) }}><button className={`studio-workflow-card ${selectedNodeId === node.id ? 'is-selected' : ''}`} type="button" onClick={() => onSelect(node.id)} onKeyDown={(event) => { if (!event.altKey) return; if (event.key === 'ArrowUp') { event.preventDefault(); reorderNode(node.id, index - 1) } if (event.key === 'ArrowDown') { event.preventDefault(); reorderNode(node.id, index + 1) } }} aria-label={`${node.title}, step ${index + 1}. Drag to reorder or press Alt and arrow keys.`}><GripVertical size={17} aria-hidden="true" /><span className="studio-workflow-index">{index + 1}</span><span className="studio-workflow-card-copy"><span className="studio-workflow-card-title"><strong>{node.title}</strong><em>{humanType(node)}</em></span><small>{primary ? `Primary action: ${primary.label}` : node.type === 'VERIFICATION' ? 'Customer confirmation with positive and negative branches' : node.type === 'COMPLETION' ? 'No further progression actions' : 'Protected/system progression'}</small><small>Customer timeline: {customerStop?.visible === false ? 'Hidden' : 'Visible'}</small></span><ChevronDown size={17} /></button><div className="studio-workflow-reorder" aria-label={`Reorder ${node.title}`}><button type="button" disabled={index === 0} title="Move up" aria-label={`Move ${node.title} up`} onClick={() => reorderNode(node.id, index - 1)}><ArrowUp size={14} /></button><button type="button" disabled={index === value.nodes.length - 1} title="Move down" aria-label={`Move ${node.title} down`} onClick={() => reorderNode(node.id, index + 1)}><ArrowDown size={14} /></button></div>{index < value.nodes.length - 1 ? <div className="studio-workflow-connector" aria-hidden="true"><span /></div> : null}</div>
      })}
    </section>
    <div className="studio-protected-rules"><LockKeyhole size={18} /><div><strong>Platform rules</strong><p>Booking must not be cancelled · actor must own the action · assigned Provider only · server time controls scheduled gates.</p></div></div>
    <TemplateModal open={templateOpen} templates={templates} coverageMode={coverageMode} fulfillmentTemplate={fulfillmentTemplate} loading={loadingTemplate} onClose={() => setTemplateOpen(false)} onChoose={chooseTemplate} />
    <Modal open={stepOpen} onClose={() => setStepOpen(false)} title="Add Workflow Step" subtitle="Choose a controlled step primitive." size="md"><div className="studio-step-picker">{STEP_OPTIONS.map((option) => <button key={option.type} type="button" onClick={() => addStep(option)}><span><strong>{option.title}</strong><small>{option.description}</small></span><Plus size={18} /></button>)}</div></Modal>
    <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Preview Workflow" subtitle="Draft simulation only. No booking or notification is changed." size="lg" footer={<><button className="btn btn-ghost" type="button" onClick={() => setPreviewOpen(false)}>Done</button><button className="btn btn-primary" type="button" onClick={() => void runPreview()}>Run Preview</button></>}><div className="studio-workflow-simulator"><div className="studio-form-grid two-col"><label className="field"><span>Current Step</span><select value={previewNode} onChange={(event) => setPreviewNode(event.target.value)}>{value.nodes.map((node) => <option key={node.id} value={node.id}>{node.title}</option>)}</select></label><label className="field"><span>Preview Audience</span><select value={previewAudience} onChange={(event) => setPreviewAudience(event.target.value as typeof previewAudience)}><option value="provider">Provider</option><option value="customer">Customer</option><option value="admin">Admin</option></select></label></div><div className="studio-toggle-list"><label className="studio-toggle-row"><span><strong>Payment completed</strong><small>Simulate the authoritative payment prerequisite.</small></span><input type="checkbox" checked={paymentReady} onChange={(event) => setPaymentReady(event.target.checked)} /></label><label className="studio-toggle-row"><span><strong>Scheduled window open</strong><small>Uses server-evaluated relative schedule timing.</small></span><input type="checkbox" checked={windowOpen} onChange={(event) => setWindowOpen(event.target.checked)} /></label></div>{preview ? <div className="studio-simulator-result"><div><strong>Allowed actions</strong>{preview.allowedActions.length ? <div className="studio-simulator-actions">{preview.allowedActions.map((item) => <span key={item.actionKey} className={item.kind === 'PRIMARY' ? 'is-primary' : ''}>{item.label}</span>)}</div> : <p>{preview.idleMessage || preview.upcomingAction?.reason || 'No action is available.'}</p>}</div><TrackingPhonePreview stops={preview.timeline} /></div> : <div className="studio-simulator-placeholder"><ShieldCheck size={25} /><p>Choose a context, then run the same controlled evaluator used by the backend.</p></div>}</div></Modal>
  </>
}

function TemplateModal({ open, templates, coverageMode, fulfillmentTemplate, loading, onClose, onChoose }: { open: boolean; templates: Array<{ key: string; label: string; fulfillmentTemplate: ServiceFulfillmentTemplate }>; coverageMode: 'LOCATION_BASED' | 'LOCATION_FREE'; fulfillmentTemplate?: ServiceFulfillmentTemplate; loading: string; onClose: () => void; onChoose: (key: string) => void }) {
  const compatible = (item: { key: string; fulfillmentTemplate: ServiceFulfillmentTemplate }) => (!fulfillmentTemplate || item.fulfillmentTemplate === fulfillmentTemplate) && (coverageMode === 'LOCATION_FREE' ? item.key === 'REMOTE_DIGITAL_STANDARD' : item.key !== 'REMOTE_DIGITAL_STANDARD')
  return <Modal open={open} onClose={onClose} title="Choose Workflow Template" subtitle="Templates initialize this mutable Draft only." size="lg"><div className="studio-template-grid">{templates.map((item) => <button key={item.key} type="button" disabled={!compatible(item) || Boolean(loading)} onClick={() => void onChoose(item.key)}><span className="studio-template-icon">{item.key.includes('REMOTE') ? <UserRoundCheck size={21} /> : <Route size={21} />}</span><span><strong>{item.label}</strong><small>{item.key.includes('REMOTE') ? 'Location-free progression without Journey, Location or Arrival.' : item.key.includes('HOME') ? 'Existing Home Visit behavior with Customer verification.' : 'Protected fulfillment milestones using current ownership rules.'}</small>{!compatible(item) ? <em>Change Fulfillment Template in Basics to use this workflow</em> : null}</span>{loading === item.key ? <span className="studio-spinner" /> : <ChevronDown size={18} />}</button>)}</div></Modal>
}

export function WorkflowInspector({ value, selectedNodeId, onChange, onSelect }: { value: ServiceWorkflowSection; selectedNodeId: string | null; onChange: (value: ServiceWorkflowSection) => void; onSelect: (id: string | null) => void }) {
  const node = value.nodes.find((item) => item.id === selectedNodeId) || null
  const primary = node ? value.actions.find((item) => item.sourceNodeId === node.id && item.kind === 'PRIMARY') || null : null
  if (!value.configured) return <InspectorEmpty title="Workflow" body="Choose a controlled template to start configuring steps and actions." />
  if (!node) return <InspectorEmpty title="Workflow" body="Select a step to inspect its action and platform mapping." />
  const patchNode = (update: Partial<ServiceWorkflowNode>) => onChange({ ...value, definitionVersion: value.definitionVersion + 1, nodes: value.nodes.map((item) => item.id === node.id ? { ...item, ...update } : item) })
  const patchAction = (update: Partial<ServiceWorkflowAction>) => primary && onChange({ ...value, definitionVersion: value.definitionVersion + 1, actions: value.actions.map((item) => item.id === primary.id ? { ...item, ...update } : item) })
  const hasCondition = (type: string) => Boolean(primary?.conditions.some((item) => item.type === type))
  const toggleCondition = (type: 'PAYMENT_READY' | 'SCHEDULE_WINDOW') => {
    if (!primary) return
    const conditions = hasCondition(type) ? primary.conditions.filter((item) => item.type !== type || item.locked) : [...primary.conditions, type === 'SCHEDULE_WINDOW' ? { type, offsetMinutes: -30, locked: false } : { type, value: true, locked: false }]
    patchAction({ conditions })
  }
  const referenced = value.actions.some((item) => item.sourceNodeId === node.id || item.targetNodeId === node.id) || value.initialNodeId === node.id
  return <><div className="studio-inspector-heading"><span>Inspector</span><h2>Step Settings</h2></div><label className="field"><span>Internal Name</span><input value={node.title} maxLength={70} onChange={(event) => patchNode({ title: event.target.value })} /></label><label className="field"><span>Stable Key</span><input value={node.stableKey} disabled /><small>Stable identity is protected once referenced.</small></label><label className="field"><span>Actor</span><select value={node.actor} onChange={(event) => patchNode({ actor: event.target.value as ServiceWorkflowNode['actor'] })}><option value="SYSTEM">System</option><option value="PROVIDER">Service Provider</option><option value="CUSTOMER">Customer</option></select></label><label className="field"><span>Domain Mapping</span><select value={node.domainStatus} onChange={(event) => patchNode({ domainStatus: event.target.value })}><option value="">Presentation-only state</option>{['ASSIGNED','PROVIDER_EN_ROUTE','REACHED_FOR_SERVICE','AWAITING_ARRIVAL_CONFIRMATION','ARRIVAL_VERIFIED','IN_PROGRESS','AWAITING_COMPLETION_CONFIRMATION','WORK_STARTED','REVIEW_READY','FINAL_DELIVERY','COMPLETED'].map((item) => <option key={item} value={item}>{item.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}</option>)}</select></label>{primary ? <><div className="studio-inspector-divider" /><span className="studio-inspector-kicker">Primary action</span><label className="field"><span>Button Label</span><input value={primary.label} maxLength={90} onChange={(event) => patchAction({ label: event.target.value })} /></label><label className="field"><span>Icon</span><select value={primary.iconKey} onChange={(event) => patchAction({ iconKey: event.target.value as ServiceWorkflowAction['iconKey'] })}>{['journey','arrival','check','start','complete','review'].map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select></label><label className="field"><span>Next Step</span><select value={primary.targetNodeId} onChange={(event) => patchAction({ targetNodeId: event.target.value })}>{value.nodes.filter((item) => item.id !== node.id).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><div className="studio-inspector-divider" /><span className="studio-inspector-kicker">Action availability</span><label className="studio-mini-toggle"><span><strong>Payment is ready</strong><small>Platform-mandatory gates remain locked.</small></span><input type="checkbox" checked={hasCondition('PAYMENT_READY')} onChange={() => toggleCondition('PAYMENT_READY')} disabled={primary.conditions.some((item) => item.type === 'PAYMENT_READY' && item.locked)} /></label><label className="studio-mini-toggle"><span><strong>Scheduled window</strong><small>Resolved using backend server time.</small></span><input type="checkbox" checked={hasCondition('SCHEDULE_WINDOW')} onChange={() => toggleCondition('SCHEDULE_WINDOW')} /></label>{hasCondition('SCHEDULE_WINDOW') ? <label className="field"><span>Minutes from appointment</span><input type="number" min={-1440} max={1440} value={primary.conditions.find((item) => item.type === 'SCHEDULE_WINDOW')?.offsetMinutes || 0} onChange={(event) => patchAction({ conditions: primary.conditions.map((item) => item.type === 'SCHEDULE_WINDOW' ? { ...item, offsetMinutes: Number(event.target.value) } : item) })} /><small>-30 means thirty minutes before.</small></label> : null}</> : null}<div className="studio-inspector-card is-protected"><LockKeyhole size={15} /><span>Actor ownership, cancellation and assigned-Provider guards are enforced by the backend.</span></div><button className="btn btn-danger btn-sm" type="button" disabled={referenced} title={referenced ? 'Resolve incoming actions and timeline references first' : undefined} onClick={() => { onChange({ ...value, nodes: value.nodes.filter((item) => item.id !== node.id), definitionVersion: value.definitionVersion + 1 }); onSelect(null) }}><Trash2 size={14} /> Delete Step</button></>
}

export function TrackingDesigner({ workflow, value, audience, selectedNodeId, onAudience, onSelect, onChange }: { workflow: ServiceWorkflowSection; value: ServiceTrackingSection; audience: 'customer' | 'provider' | 'admin'; selectedNodeId: string | null; onAudience: (value: 'customer' | 'provider' | 'admin') => void; onSelect: (id: string | null) => void; onChange: (value: ServiceTrackingSection) => void }) {
  if (!workflow.configured) return <><div className="studio-editor-heading workflow-heading"><div><span>Experience</span><h2>Tracking</h2></div><p>Tracking is derived from the published Workflow.</p></div><section className="studio-section studio-workflow-empty"><TimerReset size={28} /><h3>Workflow required</h3><p>Initialize Workflow &amp; Actions before designing audience timelines.</p></section></>
  const stops = value.audiences[audience]
  function patchStop(nodeId: string, update: Partial<ServiceTrackingStop>) {
    onChange({ ...value, configured: true, audiences: { ...value.audiences, [audience]: stops.map((item) => item.nodeId === nodeId ? { ...item, ...update } : item) } })
  }
  return <><div className="studio-editor-heading workflow-heading"><div><span>Experience</span><h2>Tracking</h2></div><p>Choose which Workflow milestones Customers, Providers and Admins see.</p></div><div className="studio-tracking-tabs" role="tablist">{(['customer','provider','admin'] as const).map((item) => <button key={item} role="tab" aria-selected={audience === item} className={audience === item ? 'is-active' : ''} type="button" onClick={() => { onAudience(item); onSelect(value.audiences[item].find((stop) => stop.visible)?.nodeId || null) }}>{item === 'customer' ? 'Customer Timeline' : item === 'provider' ? 'Provider Timeline' : 'Admin Timeline'}</button>)}</div><div className="studio-tracking-layout"><section className="studio-tracking-selector"><div><strong>Workflow milestones</strong><small>Order follows the authoritative Workflow chronology.</small></div>{stops.map((stop) => { const node = workflow.nodes.find((item) => item.id === stop.nodeId); return <button key={stop.nodeId} className={selectedNodeId === stop.nodeId ? 'is-selected' : ''} type="button" onClick={() => onSelect(stop.nodeId)}><span className={`studio-stop-check ${stop.visible ? 'is-on' : ''}`} onClick={(event) => { event.stopPropagation(); patchStop(stop.nodeId, { visible: !stop.visible }) }}>{stop.visible ? <Check size={14} /> : null}</span><span><strong>{node?.title || stop.heading}</strong><small>{stop.visible ? 'Visible' : 'Hidden'} for {audience}</small></span></button>})}</section><TrackingPhonePreview stops={stops.filter((item) => item.visible).map((item, index) => ({ key: item.nodeId, label: item.heading, description: item.description, state: index === 0 ? 'active' : 'pending', at: null }))} /></div></>
}

export function TrackingInspector({ workflow, value, audience, selectedNodeId, onChange }: { workflow: ServiceWorkflowSection; value: ServiceTrackingSection; audience: 'customer' | 'provider' | 'admin'; selectedNodeId: string | null; onChange: (value: ServiceTrackingSection) => void }) {
  const stops = value.audiences[audience]
  const stop = stops.find((item) => item.nodeId === selectedNodeId)
  if (!workflow.configured || !stop) return <InspectorEmpty title="Tracking" body="Select a Workflow milestone to edit its audience-specific presentation." />
  const patch = (update: Partial<ServiceTrackingStop>) => onChange({ ...value, configured: true, audiences: { ...value.audiences, [audience]: stops.map((item) => item.nodeId === stop.nodeId ? { ...item, ...update } : item) } })
  return <><div className="studio-inspector-heading"><span>Inspector</span><h2>{audience[0].toUpperCase() + audience.slice(1)} Timeline</h2></div><label className="studio-mini-toggle"><span><strong>Visible</strong><small>Visibility does not change Booking state.</small></span><input type="checkbox" checked={stop.visible} onChange={(event) => patch({ visible: event.target.checked })} /></label><label className="field"><span>Heading</span><input value={stop.heading} maxLength={70} onChange={(event) => patch({ heading: event.target.value })} /></label><label className="field"><span>Description</span><textarea rows={4} value={stop.description} maxLength={180} onChange={(event) => patch({ description: event.target.value })} /><small>{stop.description.length}/180 characters</small></label><label className="studio-mini-toggle"><span><strong>Show timestamp</strong><small>Only actual server transition time appears.</small></span><input type="checkbox" checked={stop.showTimestamp} onChange={(event) => patch({ showTimestamp: event.target.checked })} /></label><div className="studio-inspector-card is-protected"><LockKeyhole size={15} /><span>Tracking is a read projection and cannot transition the Booking.</span></div></>
}

function InspectorEmpty({ title, body }: { title: string; body: string }) {
  return <><div className="studio-inspector-heading"><span>Inspector</span><h2>{title}</h2></div><div className="studio-inspector-card"><span>Select an item</span><p>{body}</p></div></>
}

function TrackingPhonePreview({ stops }: { stops: Array<{ key?: string; nodeId?: string; label?: string; heading?: string; description: string; state?: string; at?: string | null }> }) {
  return <section className="studio-tracking-phone" aria-label="Timeline preview"><div className="studio-tracking-phone-top"><span>Timeline preview</span><em>Draft</em></div><div className="studio-tracking-phone-body">{stops.map((stop, index) => <div className={`studio-phone-stop is-${stop.state || 'pending'}`} key={stop.key || stop.nodeId || index}><span className="studio-phone-dot">{stop.state === 'done' ? <Check size={12} /> : null}</span><div><strong>{stop.label || stop.heading}</strong><p>{stop.description}</p>{stop.at ? <small>{new Date(stop.at).toLocaleString()}</small> : null}</div></div>)}{stops.length === 0 ? <p>No visible milestones for this audience.</p> : null}</div></section>
}
