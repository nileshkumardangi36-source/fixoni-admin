import { AlertTriangle, ArrowRight, CheckCircle2, CircleAlert, Clock3, FileClock, History, Lightbulb, Radio, RotateCcw, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createDraftFromServiceVersion, fetchServiceVersion, fetchServiceVersions } from '../../../api/serviceStudio'
import type { ServiceBlueprint, ServiceReleaseReadiness, ServiceStudioSections, ServiceStudioVersion } from '../../../types'
import { showToast } from '../../Toast'
import { Drawer } from '../../ui/Drawer'
import { Modal } from '../../ui/Modal'

type Props = {
  mode: 'validation' | 'publish'
  serviceId: string
  blueprint: ServiceBlueprint
  readiness: ServiceReleaseReadiness | null
  validating: boolean
  publishing: boolean
  runtime: 'LEGACY' | 'STUDIO_V1'
  activeVersionId: string | null
  onValidate: () => Promise<ServiceReleaseReadiness | null>
  onNavigate: (section: keyof ServiceStudioSections, entityId?: string) => void
  onPublish: (releaseNote: string, idempotencyKey: string) => Promise<boolean>
  onActivate: (versionId: string) => Promise<boolean>
  onBlueprint: (blueprint: ServiceBlueprint) => void
}

function statusLabel(status: string) { return status === 'error' ? 'Error' : status === 'warning' ? 'Warning' : status === 'recommendation' ? 'Improve' : 'Ready' }

export function ReleaseStudio(props: Props) {
  const { mode, serviceId, blueprint, readiness, validating, publishing, runtime, activeVersionId, onValidate, onNavigate, onPublish, onActivate, onBlueprint } = props
  const [releaseNote, setReleaseNote] = useState('')
  const [publishConfirm, setPublishConfirm] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [versions, setVersions] = useState<ServiceStudioVersion[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [preview, setPreview] = useState<(ServiceStudioVersion & { definition: ServiceStudioSections }) | null>(null)
  const [activateTarget, setActivateTarget] = useState<ServiceStudioVersion | null>(null)
  const [draftTarget, setDraftTarget] = useState<ServiceStudioVersion | null>(null)
  const [busyVersion, setBusyVersion] = useState(false)

  useEffect(() => { if (!readiness || readiness.revision !== blueprint.revision) void onValidate() }, [blueprint.revision]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadVersions() {
    setVersionsOpen(true); setVersionsLoading(true)
    try { const result = await fetchServiceVersions(serviceId); setVersions(result.data.items) }
    catch (error) { showToast(error instanceof Error ? error.message : 'Could not load version history', 'error') }
    finally { setVersionsLoading(false) }
  }

  async function viewVersion(version: ServiceStudioVersion) {
    setBusyVersion(true)
    try { const result = await fetchServiceVersion(serviceId, version.id); setPreview(result.data) }
    catch (error) { showToast(error instanceof Error ? error.message : 'Could not open published version', 'error') }
    finally { setBusyVersion(false) }
  }

  async function restoreDraft() {
    if (!draftTarget) return
    setBusyVersion(true)
    try {
      const result = await createDraftFromServiceVersion(serviceId, draftTarget.id, blueprint.revision)
      onBlueprint(result.data); setDraftTarget(null); setVersionsOpen(false)
      showToast(`Draft created from published v${draftTarget.versionNumber}`, 'success')
    } catch (error) { showToast(error instanceof Error ? error.message : 'Could not create Draft from version', 'error') }
    finally { setBusyVersion(false) }
  }

  async function activate() {
    if (!activateTarget) return
    setBusyVersion(true)
    if (await onActivate(activateTarget.id)) { setActivateTarget(null); await loadVersions() }
    setBusyVersion(false)
  }

  if (mode === 'validation') return <>
    <div className="studio-editor-heading workflow-heading"><div><span>Release</span><h2>Validation</h2></div><p>Check whether this Service is ready to publish.</p></div>
    <section className={`release-readiness-card ${readiness?.ready ? 'is-ready' : 'is-blocked'}`}>
      <div className="release-readiness-icon">{readiness?.ready ? <ShieldCheck /> : <CircleAlert />}</div><div><span>Release Readiness</span><h3>{readiness ? readiness.ready ? 'READY' : 'BLOCKED' : 'CHECKING'}</h3><p>{readiness?.ready ? 'No blocking errors were found in this Draft revision.' : 'Resolve every blocking error before publishing.'}</p></div>
      <div className="release-counts"><span><strong>{readiness?.counts.errors || 0}</strong> Errors</span><span><strong>{readiness?.counts.warnings || 0}</strong> Warnings</span><span><strong>{readiness?.counts.recommendations || 0}</strong> Recommendations</span></div>
      <button className="btn btn-ghost btn-sm" type="button" disabled={validating} onClick={() => void onValidate()}>{validating ? 'Checking…' : 'Run validation again'}</button>
    </section>
    <div className="release-validation-layout"><section className="release-issues"><h3>Issues</h3>{readiness?.issues.length ? readiness.issues.map((item) => <article className={`release-issue is-${item.severity}`} key={`${item.code}:${item.entityId || ''}`}><span className="release-issue-severity">{item.severity === 'error' ? <CircleAlert size={15} /> : item.severity === 'warning' ? <AlertTriangle size={15} /> : <Lightbulb size={15} />}{item.severity === 'error' ? 'Blocking error' : item.severity}</span><h4>{item.title}</h4><p>{item.message}</p><div><button className="btn btn-ghost btn-sm" type="button" onClick={() => onNavigate(item.suggestedDestination, item.entityId)}>Open {readiness.sectionSummary.find((section) => section.key === item.suggestedDestination)?.label || 'section'} <ArrowRight size={14} /></button>{item.alternateDestination ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => onNavigate(item.alternateDestination!)}>Open {readiness.sectionSummary.find((section) => section.key === item.alternateDestination)?.label || 'alternative'}</button> : null}</div></article>) : <div className="release-empty"><CheckCircle2 /><strong>No release issues</strong><p>This Draft revision is ready to publish.</p></div>}</section><section className="release-section-summary"><h3>Section status</h3>{readiness?.sectionSummary.map((item) => <button type="button" key={item.key} onClick={() => onNavigate(item.key)}><span>{item.label}</span><em className={`is-${item.status}`}>{statusLabel(item.status)}{item.issueCount ? ` · ${item.issueCount}` : ''}</em><ArrowRight size={14} /></button>)}</section></div>
  </>

  const canPublish = Boolean(readiness?.ready && readiness.revision === blueprint.revision && blueprint.hasUnpublishedChanges)
  return <>
    <div className="studio-editor-heading workflow-heading"><div><span>Release</span><h2>Publish</h2></div><p>Create an immutable version, then explicitly choose whether to activate it.</p></div>
    <section className="release-publish-overview"><div><span>Current Draft</span><strong>v{blueprint.versionNumber}</strong><small>Revision {blueprint.revision}{blueprint.hasUnpublishedChanges ? ' · Unpublished changes' : ' · No unpublished changes'}</small></div><div><span>Latest Published</span><strong>{blueprint.publishedVersionNumber ? `v${blueprint.publishedVersionNumber}` : 'None'}</strong><small>{blueprint.basePublishedVersionId ? 'Immutable and available in history' : 'First release has not been created'}</small></div><div><span>Current Live</span><strong>{runtime === 'STUDIO_V1' ? 'Studio' : 'Legacy'}</strong><small>{activeVersionId ? 'A published version is active' : 'No Studio version is active'}</small></div></section>
    <section className="studio-section release-publish-panel"><div className="studio-section-heading"><h3>Release checklist</h3><p>Publish never changes the current live runtime.</p></div><div className="release-checklist"><span className={readiness?.ready ? 'is-complete' : ''}><CheckCircle2 /> Cross-section validation passed</span><span className={blueprint.hasUnpublishedChanges ? 'is-complete' : ''}><CheckCircle2 /> Draft contains unpublished changes</span><span className="is-complete"><CheckCircle2 /> Existing version-pinned bookings remain unchanged</span></div><label className="field"><span>Release note <small>(optional)</small></span><textarea rows={3} maxLength={500} value={releaseNote} onChange={(event) => setReleaseNote(event.target.value)} placeholder="Describe the intent of this release for audit history" /><small>{releaseNote.length}/500 characters</small></label><div className="release-publish-actions"><button className="btn btn-ghost" type="button" onClick={() => void loadVersions()}><History size={16} /> Version History</button><button className="btn btn-primary" type="button" disabled={!canPublish || publishing} onClick={() => setPublishConfirm(true)}>{publishing ? 'Publishing…' : blueprint.publishedVersionNumber ? 'Publish new version' : 'Publish v1'}</button></div>{!readiness?.ready ? <button className="release-inline-blocker" type="button" onClick={() => onNavigate('workflow')}><CircleAlert size={16} /> Validation has {readiness?.counts.errors || 0} blocking error(s). Open Validation before publishing.</button> : null}</section>
    <Modal open={publishConfirm} onClose={() => setPublishConfirm(false)} title={`Publish immutable v${blueprint.versionNumber}?`} subtitle="This creates release history only. It will not activate the version." size="sm" footer={<><button className="btn btn-ghost" type="button" onClick={() => setPublishConfirm(false)}>Cancel</button><button className="btn btn-primary" type="button" disabled={publishing} onClick={async () => { const ok = await onPublish(releaseNote, crypto.randomUUID()); if (ok) { setPublishConfirm(false); setReleaseNote('') } }}>{publishing ? 'Publishing…' : 'Publish version'}</button></>}> <div className="release-confirm-copy"><FileClock /><p>The server will revalidate revision <strong>{blueprint.revision}</strong> immediately before publishing. A stale tab will be rejected.</p></div></Modal>
    <VersionHistoryModal open={versionsOpen} loading={versionsLoading || busyVersion} versions={versions} onClose={() => setVersionsOpen(false)} onView={(item) => void viewVersion(item)} onActivate={setActivateTarget} onDraft={setDraftTarget} />
    <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview ? `Published v${preview.versionNumber}` : 'Published version'} subtitle="Read-only immutable release snapshot" size="lg" footer={<button className="btn btn-primary" type="button" onClick={() => setPreview(null)}>Done</button>}>{preview ? <div className="release-version-preview"><dl><div><dt>Published by</dt><dd>{preview.publishedBy || 'Admin'}</dd></div><div><dt>Published</dt><dd>{new Date(preview.publishedAt).toLocaleString()}</dd></div><div><dt>Source revision</dt><dd>{preview.sourceRevision ?? 'Legacy metadata'}</dd></div></dl><h4>{preview.definition.basics.name}</h4><p>{preview.releaseNote || 'No release note supplied.'}</p><strong>{preview.changeSummary.summary || 'Published Studio configuration'}</strong></div> : null}</Modal>
    <Modal open={Boolean(activateTarget)} onClose={() => setActivateTarget(null)} title={activateTarget ? `Activate Studio v${activateTarget.versionNumber}?` : 'Activate version'} subtitle="Only new compatible customer loads and bookings will use this version." size="sm" footer={<><button className="btn btn-ghost" type="button" onClick={() => setActivateTarget(null)}>Cancel</button><button className="btn btn-primary" type="button" disabled={busyVersion} onClick={() => void activate()}>{busyVersion ? 'Activating…' : 'Activate version'}</button></>}><div className="release-confirm-copy"><Radio /><p>The currently active version remains in history and can be reactivated later. Existing pinned bookings are not rewritten.</p></div></Modal>
    <Modal open={Boolean(draftTarget)} onClose={() => setDraftTarget(null)} title={draftTarget ? `Create Draft from v${draftTarget.versionNumber}?` : 'Create Draft'} subtitle="This replaces the current mutable Draft; published versions stay unchanged." size="sm" footer={<><button className="btn btn-ghost" type="button" onClick={() => setDraftTarget(null)}>Cancel</button><button className="btn btn-primary" type="button" disabled={busyVersion} onClick={() => void restoreDraft()}>{busyVersion ? 'Creating…' : 'Replace current Draft'}</button></>}><div className="release-confirm-copy"><RotateCcw /><p>Unsaved Draft intent will be replaced by a copy of this immutable version. The result becomes a new unpublished Draft revision.</p></div></Modal>
  </>
}

function VersionHistoryModal({ open, loading, versions, onClose, onView, onActivate, onDraft }: { open: boolean; loading: boolean; versions: ServiceStudioVersion[]; onClose: () => void; onView: (item: ServiceStudioVersion) => void; onActivate: (item: ServiceStudioVersion) => void; onDraft: (item: ServiceStudioVersion) => void }) {
  return <Drawer open={open} onClose={onClose} title="Version History" subtitle="Latest immutable Studio releases" width={760} footer={<button className="btn btn-primary" type="button" onClick={onClose}>Done</button>}><div className="release-version-list">{loading ? <div className="release-empty"><span className="studio-spinner" /> Loading versions…</div> : versions.length ? versions.map((item) => <article key={item.id}><div className="release-version-number"><FileClock /><span><strong>v{item.versionNumber}</strong><small>{new Date(item.publishedAt).toLocaleString()}</small></span></div><div className="release-version-copy"><span>{item.isLive ? <em className="is-live"><Radio size={12} /> Live</em> : null}{item.changeSummary.firstRelease ? <em>First release</em> : null}</span><p>{item.releaseNote || item.changeSummary.summary || 'Published Studio configuration'}</p><small>By {item.publishedBy || 'Admin'} · Source revision {item.sourceRevision ?? 'legacy'}</small></div><div className="release-version-actions"><button className="btn btn-ghost btn-sm" type="button" onClick={() => onView(item)}>View</button><button className="btn btn-ghost btn-sm" type="button" onClick={() => onDraft(item)}>Create Draft From</button>{!item.isLive ? <button className="btn btn-primary btn-sm" type="button" onClick={() => onActivate(item)}>Activate</button> : null}</div></article>) : <div className="release-empty"><Clock3 /><strong>No published versions yet</strong></div>}</div></Drawer>
}
