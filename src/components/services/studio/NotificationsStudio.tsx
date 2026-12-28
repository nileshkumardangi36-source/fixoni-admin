import { BellRing, LockKeyhole, MessageSquare, Send, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { uploadImage } from '../../../api/uploads'
import type { ServiceNotificationDefinition, ServiceNotificationsSection, ServiceWorkflowSection } from '../../../types'
import { showToast } from '../../Toast'
import { AdminImageUploadControl } from '../../products/AdminImageUploadControl'

const EVENTS: Array<{ key: string; label: string; status?: string; audiences: Array<'CUSTOMER' | 'PROVIDER'>; required?: boolean }> = [
  { key: 'ASSIGNED', label: 'Assigned', audiences: ['CUSTOMER','PROVIDER'] },
  { key: 'ENROUTE', label: 'Provider Enroute', status: 'PROVIDER_EN_ROUTE', audiences: ['CUSTOMER'] },
  { key: 'ARRIVED', label: 'Provider Arrived', status: 'REACHED_FOR_SERVICE', audiences: ['CUSTOMER'] },
  { key: 'ARRIVAL_VERIFICATION', label: 'Arrival Verification Requested', status: 'AWAITING_ARRIVAL_CONFIRMATION', audiences: ['CUSTOMER'], required: true },
  { key: 'SERVICE_STARTED', label: 'Service Started', status: 'IN_PROGRESS', audiences: ['CUSTOMER'] },
  { key: 'WORK_STARTED', label: 'Work Started', status: 'WORK_STARTED', audiences: ['CUSTOMER'] },
  { key: 'READY_FOR_REVIEW', label: 'Ready for Review', status: 'REVIEW_READY', audiences: ['CUSTOMER'] },
  { key: 'COMPLETION_VERIFICATION', label: 'Completion Verification Requested', status: 'AWAITING_COMPLETION_CONFIRMATION', audiences: ['CUSTOMER'], required: true },
  { key: 'COMPLETED', label: 'Completed', status: 'COMPLETED', audiences: ['CUSTOMER','PROVIDER'] },
]

const TOKENS = ['serviceName','providerName','customerName','scheduledTime','bookingId','currentStatus']

function def(id: string, eventKey: string, audience: 'CUSTOMER' | 'PROVIDER', title: string, body: string, required = false, destination?: ServiceNotificationDefinition['tapDestination']): ServiceNotificationDefinition {
  return { id, eventKey, audience, enabled: true, push: true, inApp: true, title, body, imageUrl: '', tapDestination: destination || (audience === 'PROVIDER' ? 'PROVIDER_LIVE_PROGRESS' : 'BOOKING_TRACKING'), required }
}

export function recommendedNotifications(workflow: ServiceWorkflowSection): ServiceNotificationsSection {
  const home = workflow.templateKey === 'HOME_VISIT_STANDARD'
  const remote = workflow.templateKey === 'REMOTE_DIGITAL_STANDARD'
  const statuses = new Set(workflow.nodes.map((node) => node.domainStatus))
  const items = [def('assigned_customer','ASSIGNED','CUSTOMER','Provider Found','A professional has been assigned to your {{serviceName}} booking.'), def('assigned_provider','ASSIGNED','PROVIDER','New job assigned','{{serviceName}} is ready in your active jobs.')]
  if (home) items.push(def('enroute_customer','ENROUTE','CUSTOMER','Out for service','{{providerName}} is on the way to your {{serviceName}} location.'), def('arrived_customer','ARRIVED','CUSTOMER','Provider arrived','{{providerName}} has reached your service location.'), def('arrival_verify_customer','ARRIVAL_VERIFICATION','CUSTOMER','Confirm Provider Arrival','Has {{providerName}} reached your location?',true,'VERIFICATION_SHEET'), def('service_started_customer','SERVICE_STARTED','CUSTOMER','Service started','Your {{serviceName}} is now in progress.'))
  if (remote) items.push(def('work_started_customer','WORK_STARTED','CUSTOMER','Work started','Your professional has started working on {{serviceName}}.'), def('review_ready_customer','READY_FOR_REVIEW','CUSTOMER','Ready for review','Your {{serviceName}} project is ready for review.'))
  if (statuses.has('AWAITING_COMPLETION_CONFIRMATION')) items.push(def('completion_verify_customer','COMPLETION_VERIFICATION','CUSTOMER','Confirm Service Completion','Please confirm that {{serviceName}} has been completed.',true,'VERIFICATION_SHEET'))
  if (statuses.has('COMPLETED')) items.push(def('completed_customer','COMPLETED','CUSTOMER','Service completed','Your {{serviceName}} has been completed successfully.'), def('completed_provider','COMPLETED','PROVIDER','Job completed','{{serviceName}} has been confirmed complete.'))
  return { schemaVersion: 1, configured: true, definitions: items }
}

export function NotificationsStudio({ value, workflow, selectedId, onSelect, onChange }: { value: ServiceNotificationsSection; workflow: ServiceWorkflowSection; selectedId: string | null; onSelect: (id: string | null) => void; onChange: (value: ServiceNotificationsSection) => void }) {
  if (!workflow.configured) return <><div className="studio-editor-heading"><div><span>Service Workflow</span><h2>Notifications</h2></div><p>Event-driven Customer and Provider delivery from authoritative Workflow events.</p></div><section className="studio-section studio-workflow-empty"><BellRing size={30} /><h3>Workflow required</h3><p>Choose a controlled Workflow before configuring event notifications.</p></section></>
  if (!value.configured) return <><div className="studio-editor-heading"><div><span>Service Workflow</span><h2>Notifications</h2></div><p>Configure Customer and Provider messages triggered by this Service's events.</p></div><section className="studio-section studio-workflow-empty"><BellRing size={30} /><h3>No notification policy configured</h3><p>Use Fixoni's established copy as editable Draft defaults. Broadcasts remain separate.</p><button className="btn btn-primary" type="button" onClick={() => { const next = recommendedNotifications(workflow); onChange(next); onSelect(next.definitions[0]?.id || null) }}>Use Recommended Notifications</button></section></>
  const statuses = new Set(workflow.nodes.map((node) => node.domainStatus))
  const visibleEvents = EVENTS.filter((event) => !event.status || statuses.has(event.status))
  return <><div className="studio-editor-heading"><div><span>Service Workflow</span><h2>Notifications</h2></div><p>Push and in-app messages are presentation only; they never mutate Booking state.</p></div><section className="notification-policy"><div className="notification-policy-heading"><div><strong>Workflow events</strong><small>Supported events from the selected Workflow template</small></div><span>{value.definitions.filter((item) => item.enabled).length} enabled</span></div>{visibleEvents.map((event) => <article className="notification-event-card" key={event.key}><header><span className="notification-event-icon"><BellRing size={17} /></span><div><strong>{event.label}</strong><small>{event.required ? 'Required Customer interaction' : 'Authoritative domain event'}</small></div>{event.required ? <span className="notification-required"><LockKeyhole size={12} /> Required</span> : null}</header><div>{event.audiences.map((audience) => { const item = value.definitions.find((definition) => definition.eventKey === event.key && definition.audience === audience); if (!item) return null; return <button className={selectedId === item.id ? 'is-selected' : ''} type="button" key={audience} onClick={() => onSelect(item.id)}><span>{audience === 'CUSTOMER' ? 'Customer' : 'Assigned Provider'}</span><em className={item.enabled ? 'is-on' : ''}>{item.enabled ? 'Enabled' : 'Disabled'}</em><small>{[item.push ? 'Push' : '', item.inApp ? 'In-app' : ''].filter(Boolean).join(' + ') || 'No channels'}</small></button> })}</div></article>)}</section></>
}

export function NotificationInspector({ value, onChange }: { value: ServiceNotificationDefinition | null; onChange: (value: ServiceNotificationDefinition) => void }) {
  const [focus, setFocus] = useState<'title' | 'body'>('body')
  const [uploading, setUploading] = useState(false)
  if (!value) return <><div className="studio-inspector-heading"><span>Inspector</span><h2>Notification</h2></div><div className="studio-inspector-card"><span>Select an audience</span><p>Choose an event row to edit safe, versioned notification copy.</p></div></>
  const patch = (next: Partial<ServiceNotificationDefinition>) => onChange({ ...value, ...next })
  function insertToken(token: string) { const key = focus; patch({ [key]: `${value![key]}{{${token}}}` } as Partial<ServiceNotificationDefinition>) }
  return <><div className="studio-inspector-heading"><span>Inspector</span><h2>{value.audience === 'CUSTOMER' ? 'Customer' : 'Provider'} Notification</h2></div>
    <label className="studio-mini-toggle"><span><strong>Enabled</strong><small>{value.required ? 'Required for workflow progression.' : 'Optional event notification.'}</small></span><input type="checkbox" checked={value.enabled} disabled={value.required} onChange={(event) => patch({ enabled: event.target.checked })} /></label>
    <div className="studio-toggle-list"><label className="studio-toggle-row"><span><strong>Push Notification</strong><small>Delivered through existing FCM infrastructure.</small></span><input type="checkbox" checked={value.push} onChange={(event) => patch({ push: event.target.checked })} /></label><label className="studio-toggle-row"><span><strong>In-App Notification</strong><small>Durable and authoritative fallback.</small></span><input type="checkbox" checked={value.inApp} disabled={value.required} onChange={(event) => patch({ inApp: event.target.checked })} /></label></div>
    <label className="field"><span>Title</span><input value={value.title} maxLength={65} onFocus={() => setFocus('title')} onChange={(event) => patch({ title: event.target.value })} /><small>{value.title.length}/65 characters</small></label>
    <label className="field"><span>Body</span><textarea rows={5} value={value.body} maxLength={180} onFocus={() => setFocus('body')} onChange={(event) => patch({ body: event.target.value })} /><small>{value.body.length}/180 characters</small></label>
    <div className="notification-token-picker"><strong>Insert variable</strong><div>{TOKENS.map((token) => <button type="button" key={token} onClick={() => insertToken(token)}>{token.replace(/([A-Z])/g, ' $1')}</button>)}</div></div>
    <label className="field"><span>Tap destination</span><select value={value.tapDestination} onChange={(event) => patch({ tapDestination: event.target.value as ServiceNotificationDefinition['tapDestination'] })}><option value="BOOKING_TRACKING">Booking Tracking</option><option value="VERIFICATION_SHEET">Verification Sheet</option><option value="PROVIDER_LIVE_PROGRESS">Provider Live Progress</option><option value="JOB_BRIEF">Job Brief</option><option value="NONE">No destination</option></select></label>
    {value.imageUrl ? <div className="notification-image-preview"><img src={value.imageUrl} alt="Notification" /><button className="btn btn-ghost btn-sm" type="button" onClick={() => patch({ imageUrl: '' })}>Remove image</button></div> : <AdminImageUploadControl label={uploading ? 'Uploading…' : 'Add expanded image'} busy={uploading} accept="image" multiple={false} onFiles={async (files) => { const file = Array.from(files)[0]; if (!file) return; setUploading(true); try { const result = await uploadImage(file, 'service-studio/notifications'); patch({ imageUrl: result.data.url }); showToast('Notification image uploaded', 'success') } catch (error) { showToast(error instanceof Error ? error.message : 'Image upload failed', 'error') } finally { setUploading(false) } }} onExisting={(assets) => { const asset = assets[0]; if (asset) patch({ imageUrl: asset.url }) }} />}
    <NotificationPreview value={value} />
    <div className="studio-inspector-card is-protected"><ShieldCheck size={15} /><span>Only allow-listed variables resolve on the server. Customer answers, phone and address cannot enter lock-screen copy.</span></div>
  </>
}

function resolveSample(value: string) { return value.replaceAll('{{providerName}}','Rahul').replaceAll('{{serviceName}}','AC Service').replaceAll('{{customerName}}','Prakash').replaceAll('{{scheduledTime}}','7 Sep, 4:00 PM').replaceAll('{{bookingId}}','FXN-1042').replaceAll('{{currentStatus}}','Enroute') }
function NotificationPreview({ value }: { value: ServiceNotificationDefinition }) {
  return <div className="notification-preview"><span>Approximate mobile preview</span><article>{value.imageUrl ? <img src={value.imageUrl} alt="" /> : null}<header><strong>Fixoni</strong><small>2 min ago</small></header><h4>{resolveSample(value.title) || 'Notification title'}</h4><p>{resolveSample(value.body) || 'Notification body'}</p><footer>{value.push ? <span><Send size={12} /> Push</span> : null}{value.inApp ? <span><MessageSquare size={12} /> In-app</span> : null}</footer></article></div>
}
