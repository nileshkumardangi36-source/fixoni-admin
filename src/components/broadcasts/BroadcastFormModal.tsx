import './broadcast.css'
import { useEffect, useMemo, useState } from 'react'
import { Users, BriefcaseBusiness, ShoppingBag, Image, MousePointerClick, RefreshCw, Send, Timer, X } from 'lucide-react'
import {
  createBroadcast,
  fetchAudienceCounts,
  type AudienceCounts,
  type Segment,
  repeatBroadcast,
  updateBroadcast,
  updateBroadcastContent,
  type Broadcast,
  type BroadcastInput,
} from '../../api/broadcasts'
import { fetchActiveProducts } from '../../api/products'
import { fetchAdminServices } from '../../api/services'
import { deleteImage, uploadImage } from '../../api/uploads'
import { isImageFile } from '../../utils/imageFile'
import { ImageUploadZone } from '../products/ImageUploadZone'
import { AdminSelect } from '../ui/AdminSelect'
import { Modal } from '../ui/Modal'

const TITLE_MAX = 80
const DESCRIPTION_MAX = 240
const IMAGE_MAX_BYTES = 8 * 1024 * 1024
const WEEKDAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 7, label: 'Sunday' },
]
const TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
]
const CLICK_DESTINATIONS: Array<{ value: Broadcast['clickDestination']; label: string }> = [
  { value: 'home', label: 'Home' },
  { value: 'categories', label: 'Categories' },
  { value: 'orders', label: 'My Orders' },
  { value: 'services', label: 'Services' },
  { value: 'cart', label: 'Cart' },
  { value: 'profile', label: 'Profile' },
  { value: 'wishlist', label: 'Wishlist' },
]

function dateInput(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function fieldsInTimezone(value: string | null | undefined, timezone: string) {
  if (!value) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value))
  const map = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
  return { date: `${map.year}-${map.month}-${map.day}`, time: `${map.hour}:${map.minute}` }
}

function formatTime(value: string) {
  if (!value) return 'the selected time'
  const [hour, minute] = value.split(':').map(Number)
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2026, 0, 1, hour, minute),
  )
}

function scheduleSummary(form: FormState) {
  if (form.type === 'instant') return 'This broadcast will be queued for sending immediately.'
  if (form.type === 'scheduled') {
    return form.scheduleDate && form.time
      ? `This broadcast will be sent once on ${form.scheduleDate} at ${formatTime(form.time)} (${form.timezone}).`
      : 'Choose a date and time for this one-time broadcast.'
  }
  const cadence =
    form.frequency === 'daily'
      ? 'every day'
      : form.frequency === 'weekly'
        ? `every ${WEEKDAYS.filter((day) => form.weekdays.includes(day.value)).map((day) => day.label).join(', ') || 'selected weekday'}`
        : `every month on day ${form.dayOfMonth || '—'}`
  const ending =
    form.endMode === 'date'
      ? ` until ${form.endDate || 'the selected date'}`
      : form.endMode === 'occurrences'
        ? ` for ${form.maxOccurrences || '—'} occurrences`
        : ' with no end date'
  return `This broadcast will be sent ${cadence} at ${formatTime(form.time)}, from ${form.startDate || 'the selected start date'}${ending} (${form.timezone}).`
}

type ImageSlot = 'thumbnail' | 'banner'
const apps = [
  { label: 'Customer app', icon: ShoppingBag, keys: ['CUSTOMER_MEMBER', 'CUSTOMER_GUEST'] },
  { label: 'Technician app', icon: BriefcaseBusiness, keys: ['TECHNICIAN_MEMBER', 'TECHNICIAN_GUEST'] },
] as const

type FormState = {
  audience: Segment[]
  partnerDestination: Broadcast['partnerDestination']
  thumbnailUrl: string
  thumbnailPublicId: string
  title: string
  description: string
  imageUrl: string
  imagePublicId: string
  showExpandedImage: boolean
  clickDestination: Broadcast['clickDestination']
  clickTargetType: Broadcast['clickTargetType']
  clickTargetId: string
  type: Broadcast['type']
  timezone: string
  scheduleDate: string
  time: string
  frequency: 'daily' | 'weekly' | 'monthly'
  weekdays: number[]
  dayOfMonth: number
  startDate: string
  endMode: 'date' | 'occurrences' | 'none'
  endDate: string
  maxOccurrences: number
}

function initialState(editing: Broadcast | null, template: Broadcast | null): FormState {
  const source = editing || template
  const timezone = source?.timezone || 'Asia/Kolkata'
  const scheduled = fieldsInTimezone(source?.schedule.scheduledAt, timezone)
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return {
    audience: source?.audience || [],
    partnerDestination: source?.partnerDestination || 'home',
    thumbnailUrl: source?.thumbnailUrl || '',
    thumbnailPublicId: source?.thumbnailPublicId || '',
    title: source?.title || '',
    description: source?.description || '',
    imageUrl: source?.imageUrl || '',
    imagePublicId: source?.imagePublicId || '',
    showExpandedImage: source?.showExpandedImage !== false,
    clickDestination: source?.clickDestination || 'home',
    clickTargetType: source?.clickTargetType || 'section',
    clickTargetId: source?.clickTargetId || '',
    type: template ? 'instant' : source?.type || 'instant',
    timezone,
    scheduleDate: template ? dateInput(tomorrow) : scheduled?.date || dateInput(tomorrow),
    time: scheduled?.time || source?.schedule.timeOfDay || '14:00',
    frequency: (source?.schedule.frequency || 'daily') as FormState['frequency'],
    weekdays: source?.schedule.weekdays?.length ? source.schedule.weekdays : [1],
    dayOfMonth: source?.schedule.dayOfMonth || 1,
    startDate: template ? dateInput(tomorrow) : source?.schedule.startDate || dateInput(tomorrow),
    endMode: (template ? 'date' : source?.schedule.endMode || 'date') as FormState['endMode'],
    endDate: template ? dateInput(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)) : source?.schedule.endDate || dateInput(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
    maxOccurrences: source?.schedule.maxOccurrences || 8,
  }
}

export function BroadcastFormModal({
  open,
  editing,
  template = null,
  onClose,
  onSaved,
}: {
  open: boolean
  editing: Broadcast | null
  template?: Broadcast | null
  onClose: () => void
  onSaved: (broadcast: Broadcast) => void
}) {
  const [form, setForm] = useState<FormState>(() => initialState(editing, template))
  const [uploading, setUploading] = useState(false)
  const [removingImage, setRemovingImage] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [temporary, setTemporary] = useState<Partial<Record<ImageSlot, string>>>({})
  const [counts, setCounts] = useState<AudienceCounts | null>()
  const [reload, setReload] = useState(0)
  const customer = form.audience.some(key => key.startsWith('CUSTOMER_'))
  const partner = form.audience.some(key => key.startsWith('TECHNICIAN_'))
  const reach = counts && form.audience.reduce((total, key) => total + counts[key], 0)
  useEffect(() => {
    let active = true
    fetchAudienceCounts().then(result => {
      if (active) setCounts(result.data)
    }).catch(() => { if (active) setCounts(null) })
    return () => { active = false }
  }, [reload])
  const [targetSearch, setTargetSearch] = useState('')
  const [targetOptions, setTargetOptions] = useState<Array<{ value: string; label: string }>>([])
  const [selectedTargetLabel, setSelectedTargetLabel] = useState(
    () => (editing || template)?.clickTargetLabel || '',
  )
  const [targetsLoading, setTargetsLoading] = useState(false)
  const finalContentEdit = Boolean(editing && ['completed', 'failed', 'cancelled'].includes(editing.status))
  const repeatMode = Boolean(template)
  const summary = useMemo(
    () => repeatMode
      ? 'This same broadcast will be queued now. Existing card, schedule details, and run history are preserved.'
      : finalContentEdit
        ? 'Delivery timing and previous run history will remain unchanged.'
        : scheduleSummary(form),
    [finalContentEdit, form, repeatMode],
  )
  const visibleTargetOptions = useMemo(() => {
    const selected = form.clickTargetId && selectedTargetLabel
      ? [{ value: form.clickTargetId, label: selectedTargetLabel }]
      : []
    return [...selected, ...targetOptions].filter(
      (item, index, all) => all.findIndex((value) => value.value === item.value) === index,
    )
  }, [form.clickTargetId, selectedTargetLabel, targetOptions])

  useEffect(() => {
    if (form.clickTargetType === 'section') {
      setTargetOptions([])
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      setTargetsLoading(true)
      const request = form.clickTargetType === 'product'
        ? fetchActiveProducts({ q: targetSearch.trim() || undefined, status: 'active', limit: 50 }).then((result) =>
            result.data.items.map((item) => ({ value: item.id, label: item.name })),
          )
        : fetchAdminServices().then((result) => {
            const term = targetSearch.trim().toLowerCase()
            return result.data.items
              .filter((item) => item.isActive && (!term || item.name.toLowerCase().includes(term)))
              .slice(0, 50)
              .map((item) => ({ value: item.id, label: item.name }))
          })
      request
        .then((options) => {
          if (cancelled) return
          setTargetOptions(options)
        })
        .catch(() => { if (!cancelled) setTargetOptions([]) })
        .finally(() => { if (!cancelled) setTargetsLoading(false) })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [form.clickTargetType, targetSearch])

  function patch(next: Partial<FormState>) {
    setForm((current) => ({ ...current, ...next }))
  }

  async function setMedia(slot: ImageSlot, url: string, publicId: string, uploaded = false) {
    const previous = temporary[slot]
    const otherId = slot === 'banner' ? form.thumbnailPublicId : form.imagePublicId
    const ownedId = publicId.startsWith('broadcasts/') ? publicId : ''
    patch(slot === 'banner'
      ? { imageUrl: url, imagePublicId: ownedId, showExpandedImage: !!url }
      : { thumbnailUrl: url, thumbnailPublicId: ownedId })
    setTemporary(current => ({ ...current, [slot]: uploaded ? publicId : undefined }))
    if (previous && previous !== publicId && previous !== otherId) {
      setRemovingImage(true)
      await deleteImage(previous).catch(() => {})
      setRemovingImage(false)
    }
  }

  async function handleImage(slot: ImageSlot, files: FileList | File[]) {
    const file = files[0]
    if (!file || !isImageFile(file)) return setError('Choose a supported image file')
    if (file.size > IMAGE_MAX_BYTES) return setError('Image must be 8 MB or smaller')
    setUploading(true)
    setError('')
    try {
      const result = await uploadImage(file, 'broadcasts')
      await setMedia(slot, result.data.url, result.data.publicId, true)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Image upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function closeModal() {
    if (uploading || saving || removingImage) return
    setRemovingImage(true)
    await Promise.all(Object.values(temporary).map(id => id && deleteImage(id).catch(() => {})))
    onClose()
  }

  function payload(): BroadcastInput {
    return {
      audience: form.audience,
      partnerDestination: form.partnerDestination,
      thumbnailUrl: form.thumbnailUrl,
      thumbnailPublicId: form.thumbnailPublicId,
      title: form.title.trim(),
      description: form.description.trim(),
      imageUrl: form.imageUrl,
      imagePublicId: form.imagePublicId,
      showExpandedImage: form.showExpandedImage,
      clickDestination: form.clickDestination,
      clickTargetType: customer ? form.clickTargetType : 'section',
      clickTargetId: form.clickTargetType === 'section' ? undefined : form.clickTargetId,
      type: form.type,
      timezone: form.timezone,
      schedule:
        form.type === 'scheduled'
          ? { date: form.scheduleDate, time: form.time }
          : form.type === 'recurring'
            ? {
                frequency: form.frequency,
                time: form.time,
                startDate: form.startDate,
                weekdays: form.frequency === 'weekly' ? form.weekdays : [],
                dayOfMonth: form.frequency === 'monthly' ? form.dayOfMonth : undefined,
                endMode: form.endMode,
                endDate: form.endMode === 'date' ? form.endDate : undefined,
                maxOccurrences: form.endMode === 'occurrences' ? form.maxOccurrences : undefined,
              }
            : undefined,
    }
  }

  async function submit() {
    setError('')
    if (!counts) return setError('Check audience availability before sending')
    if (!form.audience.length) return setError('Select at least one audience')
    if (!form.title.trim()) return setError('Title is required')
    if (!form.description.trim()) return setError('Description is required')
    if (customer && form.clickTargetType !== 'section' && !form.clickTargetId) {
      return setError(`Choose a specific ${form.clickTargetType}`)
    }
    setSaving(true)
    try {
      const result = template
        ? await repeatBroadcast(template.id, payload())
        : editing
        ? finalContentEdit
          ? await updateBroadcastContent(editing.id, payload())
          : await updateBroadcast(editing.id, payload())
        : await createBroadcast(payload())
      setTemporary({})
      onSaved(result.data)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save broadcast')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => { void closeModal() }}
      title={template ? 'Repeat broadcast' : editing ? 'Edit broadcast' : 'Create broadcast'}
      subtitle={repeatMode ? 'Review recipients and content before sending again.' : finalContentEdit ? 'Changes apply to future repeats.' : 'Choose recipients, compose a message and set delivery time.'}
      size="lg"
      loading={saving || uploading || removingImage}
      className="broadcast-modal"
      footer={
        <div className="broadcast-modal-footer">
          <div className="broadcast-schedule-summary">{error ? <span role="alert" className="form-error">{error}</span> : <><Timer size={17} /><span>{summary}</span></>}</div>
          <div className="modal-actions">
            <button className="btn btn-ghost" type="button" onClick={() => { void closeModal() }} disabled={saving || uploading || removingImage}>Cancel</button>
            <button className="btn btn-primary" type="button" onClick={submit} disabled={saving || uploading || removingImage || !form.audience.length || !counts}>
              {saving ? 'Saving…' : template ? 'Repeat broadcast' : editing ? 'Save changes' : form.type === 'instant' ? 'Send now' : 'Schedule'}
            </button>
          </div>
        </div>
      }
    >
      <div className="bc-compose">
      <div className="broadcast-form">
        <section className="broadcast-form-section">
          <div className="broadcast-section-heading"><Users size={18} /><div><h3>Audience</h3><p>Select one or more groups. Each count represents devices with notifications enabled.</p></div></div>
          <div className="bc-columns">
            {apps.map(({ label, icon: Icon, keys }) => (
              <div className="bc-group" role="group" aria-label={label} key={label}>
                <strong><Icon size={16} />{label}</strong>
                {keys.map((key, index) => (
                  <label key={key} className={form.audience.includes(key) ? 'is-selected' : ''}>
                    <input type="checkbox" checked={form.audience.includes(key)}
                      onChange={event => patch({ audience: event.target.checked
                        ? [...form.audience, key] : form.audience.filter(k => k !== key) })} />
                    {index === 0 ? 'Signed in' : 'Guests'}
                    <span>{counts?.[key]?.toLocaleString('en-IN') ?? '—'}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>
          {counts === null && <div role="alert" className="form-error">Could not verify the audience. <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setCounts(undefined); setReload(value => value + 1) }}>Retry</button></div>}
          <p className="field-help">Guests include people who opened the app without signing in or signed out. Groups are checked again at send time.</p>
        </section>
        <section className="broadcast-form-section">
          <div className="broadcast-section-heading"><Send size={18} /><div><h3>Content</h3><p>Use a short title and put the most important detail first.</p></div></div>
          <label className="field">
            <span className="field-label-row"><span>Title</span><small>{form.title.length}/{TITLE_MAX}</small></span>
            <input maxLength={TITLE_MAX} value={form.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Weekend service offer" />
          </label>
          <label className="field">
            <span className="field-label-row"><span>Description</span><small>{form.description.length}/{DESCRIPTION_MAX}</small></span>
            <textarea rows={4} maxLength={DESCRIPTION_MAX} value={form.description} onChange={(e) => patch({ description: e.target.value })} placeholder="Write a short message for your audience." />
          </label>
          {customer && <div className="field broadcast-click-target">
            <span className="field-label-row"><span>Customer app destination</span><MousePointerClick size={15} /></span>
            <div className="broadcast-target-grid">
              <AdminSelect
                value={form.clickTargetType}
                onChange={(clickTargetType) => {
                  patch({ clickTargetType: clickTargetType as Broadcast['clickTargetType'], clickTargetId: '' })
                  setSelectedTargetLabel('')
                  setTargetSearch('')
                }}
                options={[
                  { value: 'section', label: 'App section' },
                  { value: 'product', label: 'Specific product' },
                  { value: 'service', label: 'Specific service' },
                ]}
              />
              {form.clickTargetType === 'section' ? (
                <AdminSelect
                  value={form.clickDestination}
                  onChange={(clickDestination) => patch({ clickDestination: clickDestination as Broadcast['clickDestination'] })}
                  options={CLICK_DESTINATIONS}
                />
              ) : (
                <AdminSelect
                  value={form.clickTargetId}
                  onChange={(clickTargetId) => {
                    patch({ clickTargetId })
                    setSelectedTargetLabel(
                      visibleTargetOptions.find((option) => option.value === clickTargetId)?.label || '',
                    )
                  }}
                  options={visibleTargetOptions}
                  placeholder={targetsLoading ? 'Loading…' : `Select ${form.clickTargetType}`}
                />
              )}
            </div>
            {form.clickTargetType !== 'section' ? (
              <label className="broadcast-target-search"><span>Search {form.clickTargetType}s</span><input value={targetSearch} onChange={(event) => setTargetSearch(event.target.value)} placeholder={`Search by ${form.clickTargetType} name…`} /></label>
            ) : null}
          </div>}
          {partner && <div className="field broadcast-click-target">
            <span className="field-label-row"><span>Technician app destination</span><MousePointerClick size={15} /></span>
            <AdminSelect value={form.partnerDestination}
              onChange={value => patch({ partnerDestination: value as Broadcast['partnerDestination'] })}
              options={['home', 'bookings', 'wallet', 'earnings', 'profile'].map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} />
            {form.audience.includes('TECHNICIAN_GUEST') && <p className="field-help">Guests will be asked to sign in to access partner screens.</p>}
          </div>}
        </section>

        <section className="broadcast-form-section">
          <div className="broadcast-section-heading"><Image size={18} /><div><h3>Images</h3><p>Attach either image or both. JPG, PNG or WebP up to 8 MB each.</p></div></div>
          <div className="bc-columns">
            {(['thumbnail', 'banner'] as const).map(slot => {
              const thumb = slot === 'thumbnail'
              const url = thumb ? form.thumbnailUrl : form.imageUrl
              const label = thumb ? 'Thumbnail' : 'Expanded banner'
              return <div className="bc-media" key={slot}>
                <strong>{label}<small>{thumb ? '1:1' : '2:1'}</small></strong>
                {url && <div className="broadcast-image-preview-media">
                  <img className={thumb ? 'bc-square' : ''} src={url} alt={label} />
                  <button className="broadcast-image-remove" type="button" aria-label={'Remove ' + label}
                    disabled={saving || removingImage || uploading} onClick={() => void setMedia(slot, '', '')}><X size={15} /></button>
                </div>}
                <ImageUploadZone multiple={false} variant="panel" uploading={uploading} disabled={saving || removingImage}
                  label={url ? 'Replace image' : 'Upload ' + slot} hint={thumb ? 'Square · 192 × 192 px' : 'Wide · 1080 × 540 px'}
                  onFiles={files => handleImage(slot, files)}
                  onExisting={assets => { if (assets[0]) void setMedia(slot, assets[0].url, assets[0].publicId) }} />
              </div>
            })}
          </div>
          {form.imageUrl && <label className="bc-expand"><input type="checkbox" checked={form.showExpandedImage} onChange={e => patch({ showExpandedImage: e.target.checked })} />Show banner when expanded</label>}
        </section>

        {!repeatMode ? <section className="broadcast-form-section">
          <div className="broadcast-section-heading"><RefreshCw size={18} /><div><h3>Delivery timing</h3><p>When should this broadcast be sent?</p></div></div>
          {finalContentEdit ? (
            <div className="broadcast-immutable-note">
              This delivery has finished. Its timing and run history stay unchanged; use <strong>Repeat</strong> on the card to send it again.
            </div>
          ) : <>
          <div className="broadcast-timing-options">
            {([
              ['instant', 'Send Now', 'Queue delivery immediately'],
              ['scheduled', 'Schedule Once', 'Send once at a future date and time'],
              ['recurring', 'Repeat', 'Daily, weekly, or monthly schedule'],
            ] as const).map(([value, label, help]) => (
              <label key={value} className={`broadcast-radio-card ${form.type === value ? 'active' : ''} ${editing && value === 'instant' ? 'disabled' : ''}`}>
                <input type="radio" name="broadcast-type" value={value} checked={form.type === value} disabled={Boolean(editing && value === 'instant')} onChange={() => patch({ type: value })} />
                <span><strong>{label}</strong><small>{help}</small></span>
              </label>
            ))}
          </div>

          {form.type !== 'instant' ? (
            <div className="broadcast-form-grid">
              {form.type === 'scheduled' ? (
                <label className="field"><span>Date</span><input type="date" value={form.scheduleDate} onChange={(e) => patch({ scheduleDate: e.target.value })} /></label>
              ) : (
                <label className="field"><span>Starts</span><input type="date" value={form.startDate} onChange={(e) => patch({ startDate: e.target.value })} /></label>
              )}
              <label className="field"><span>Time</span><input type="time" value={form.time} onChange={(e) => patch({ time: e.target.value })} /></label>
              <label className="field"><span>Timezone</span><AdminSelect value={form.timezone} onChange={(timezone) => patch({ timezone })} options={TIMEZONES.map((value) => ({ value, label: value }))} /></label>
            </div>
          ) : null}

          {form.type === 'recurring' ? (
            <div className="broadcast-recurrence">
              <label className="field"><span>Frequency</span><AdminSelect value={form.frequency} onChange={(frequency) => patch({ frequency: frequency as FormState['frequency'] })} options={[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} /></label>
              {form.frequency === 'weekly' ? (
                <div className="field"><span>Repeat on</span><div className="broadcast-weekdays">{WEEKDAYS.map((day) => <button key={day.value} type="button" className={form.weekdays.includes(day.value) ? 'active' : ''} onClick={() => patch({ weekdays: form.weekdays.includes(day.value) ? form.weekdays.filter((value) => value !== day.value) : [...form.weekdays, day.value].sort() })}>{day.label.slice(0, 3)}</button>)}</div></div>
              ) : null}
              {form.frequency === 'monthly' ? <label className="field broadcast-month-day"><span>Every month on day</span><input type="number" min={1} max={31} value={form.dayOfMonth} onChange={(e) => patch({ dayOfMonth: Number(e.target.value) })} /><p className="field-help">Months without this date are safely skipped.</p></label> : null}
              <div className="field"><span>Ends</span><div className="broadcast-end-options">
                <label><input type="radio" checked={form.endMode === 'date'} onChange={() => patch({ endMode: 'date' })} /> On date</label>
                <label><input type="radio" checked={form.endMode === 'occurrences'} onChange={() => patch({ endMode: 'occurrences' })} /> After occurrences</label>
                <label><input type="radio" checked={form.endMode === 'none'} onChange={() => patch({ endMode: 'none' })} /> No end date</label>
              </div></div>
              {form.endMode === 'date' ? <label className="field broadcast-compact-field"><span>End date</span><input type="date" value={form.endDate} onChange={(e) => patch({ endDate: e.target.value })} /></label> : null}
              {form.endMode === 'occurrences' ? <label className="field broadcast-compact-field"><span>Occurrences</span><input type="number" min={1} max={1000} value={form.maxOccurrences} onChange={(e) => patch({ maxOccurrences: Number(e.target.value) })} /></label> : null}
            </div>
          ) : null}
          </>}
        </section> : null}
      </div>
      <aside className="bc-preview">
        <h3>Notification preview</h3>
        <div className="bc-preview-card">
          <small>Fixoni · Now</small>
          <div className="bc-message">
            <div><strong>{form.title || 'Notification title'}</strong><p>{form.description || 'Your message will appear here.'}</p></div>
            {form.thumbnailUrl && <img src={form.thumbnailUrl} alt="Thumbnail preview" />}
          </div>
          {form.showExpandedImage && form.imageUrl && <img src={form.imageUrl} alt="Expanded banner preview" />}
        </div>
        <p>Layout varies by device. Expand the notification to see the banner.</p>
        <div className="bc-total">
          <span>Estimated devices</span>
          <strong>{form.audience.length ? reach?.toLocaleString('en-IN') ?? '—' : 0}</strong>
          {!form.audience.length ? <p>Choose an audience to get started.</p> :
            apps.map(app => {
              const groups = app.keys.filter(key => form.audience.includes(key))
              return groups.length ? <div key={app.label}>{app.label}<b>{groups.length === 2 ? 'All' : groups[0].endsWith('GUEST') ? 'Guests' : 'Signed in'}</b></div> : null
            })}
          {reach === 0 && !!form.audience.length && <p role="status">No eligible devices in these groups yet.</p>}
          {counts === undefined && <p>Checking devices…</p>}
        </div>
      </aside>
      </div>
    </Modal>
  )
}
