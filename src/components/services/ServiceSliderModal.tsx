import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { uploadImage } from '../../api/uploads'
import type { ServiceCategory, TechnicianService } from '../../types'
import { ImageUploadZone } from '../products/ImageUploadZone'
import { showToast } from '../Toast'
import './serviceSlider.css'

type Card = {
  cardId?: string
  image: string; title: string; subtitle: string; button: string
  target: 'category' | 'service'; targetId: string; enabled: boolean
}
type Slider = { items: Card[]; revision: number }
type Props = { services: TechnicianService[]; categories: ServiceCategory[]; onClose: () => void }
const path = '/service-slider/manage'

export function ServiceSliderModal({ services, categories, onClose }: Props) {
  const [data, setData] = useState<Slider | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [selected, select] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    apiRequest<{ data: Slider }>(path, { signal: controller.signal })
      .then(res => setData(res.data))
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [])
  const items = data?.items ?? []
  const card = items[selected]
  const options = card?.target === 'category' ? categories : services.filter(s => s.isActive)
  const destination = options.find(o => o.id === card?.targetId)
  const defaultButton = card?.target === 'category' ? 'View category' : 'View service'

  function change(next: Card[], index: number) {
    if (!data || busy) return
    setData({ ...data, items: next })
    select(Math.max(0, index))
    setError('')
  }
  function patch(fields: Partial<Card>) {
    change(items.map((c, i) => i === selected ? { ...c, ...fields } : c), selected)
  }
  function move(index: number) {
    const next = items.slice()
    next.splice(index, 0, ...next.splice(selected, 1))
    change(next, index)
  }
  async function upload(file?: File) {
    if (!file || busy) return
    setBusy(true)
    try {
      const res = await uploadImage(file, 'services')
      patch({ image: res.data.url })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally { setBusy(false) }
  }
  async function save() {
    if (!data || busy) return
    const invalid = items.findIndex(c => !c.image || !c.targetId)
    if (invalid >= 0) {
      select(invalid)
      setError('Choose an image and a destination for card ' + (invalid + 1) + '.')
      return
    }
    setBusy(true)
    try {
      const saved = await apiRequest<{ alertsQueued?:number;alertsFailed?:number }>(path, { method: 'PUT', body: { items, revision: data.revision } })
      showToast(saved.alertsFailed ? 'Slider saved. Some notifications could not be queued.' :
        saved.alertsQueued ? 'Slider saved. Customer notifications queued.' : 'Services slider saved')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save slider')
    } finally { setBusy(false) }
  }
  return <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Services slider">
    <div className="modal-card modal-card-fixed services-slider-editor">
      <div className="modal-header">
        <h3>Services slider</h3>
        <button type="button" className="icon-btn" aria-label="Close" disabled={busy} onClick={onClose}><X size={18}/></button>
      </div>
      <div className="modal-scroll">
        <fieldset className="modal-body" disabled={busy}>
          {!data && !error && <p>Loading slider…</p>}
          {data && <div className="slide-options">
            {items.map((c, i) => <button type="button" className="btn btn-ghost btn-sm" key={i} aria-pressed={i === selected} onClick={() => select(i)}>
              {c.image && <img src={c.image} alt="" />} {i + 1}{c.enabled ? '' : ' · Hidden'}
            </button>)}
            <button className="btn btn-ghost btn-sm" disabled={items.length >= 12} onClick={() => change([...items, { image: '', title: '', subtitle: '', button: '', enabled: true, target: 'service', targetId: '' }], items.length)}><Plus size={14}/> Add card</button>
          </div>}
          {card && <p className="muted-note">When this card first goes live, the notification uses its photo, heading, subtitle and button text. Tapping it opens the selected destination. Edits and reordering won’t resend it.</p>}
          {data && !card && <p className="muted-note">Add a card to feature a service or category. Saving an empty list hides the slider.</p>}
          {card && <>
            <div className="slide-editor-grid">
              <div>
                <div className="slide-preview">
                  {card.image && <img src={card.image} alt="" />}
                  <strong>{card.title || destination?.name || 'Card heading'}</strong>
                  {card.subtitle && <span>{card.subtitle}</span>}
                  <b>{card.button || defaultButton} ↗</b>
                </div>
                <p className="muted-note">2:1 landscape · 1600 × 800 px. Keep the subject on the right.</p>
                <ImageUploadZone key={selected} uploading={busy} label={card.image ? 'Replace image' : 'Upload image'}
                  onFiles={files => upload(Array.from(files)[0])} onExisting={assets => assets[0] && patch({ image: assets[0].url })} />
              </div>
              <div className="slide-fields">
                <label className="field"><span>Open on tap</span>
                  <select value={card.target} onChange={e => patch({ target: e.target.value as Card['target'], targetId: '' })}>
                    <option value="service">Service</option><option value="category">Category</option>
                  </select>
                </label>
                <label className="field"><span>Destination</span><select value={card.targetId} onChange={e => patch({ targetId: e.target.value })}>
                  <option value="">Choose a {card.target}</option>
                  {card.targetId && !destination && <option disabled value={card.targetId}>Unavailable</option>}
                  {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select></label>
                <label className="field"><span>Heading</span><input maxLength={80} placeholder={destination?.name || 'Use destination name'} value={card.title} onChange={e => patch({ title: e.target.value })} /></label>
                <label className="field"><span>Subtitle</span><input maxLength={90} placeholder={card.target === 'service' ? 'Use live price when available' : 'Optional'} value={card.subtitle} onChange={e => patch({ subtitle: e.target.value })} /></label>
                <label className="field"><span>Button label</span><input maxLength={24} placeholder={defaultButton} value={card.button} onChange={e => patch({ button: e.target.value })} /></label>
              </div>
            </div>
            <div className="slide-options">
              <label><input type="checkbox" checked={card.enabled} onChange={e => patch({ enabled: e.target.checked })}/> Visible</label>
              <button className="icon-btn" aria-label="Move earlier" disabled={!selected} onClick={() => move(selected - 1)}><ArrowUp size={16}/></button>
              <button className="icon-btn" aria-label="Move later" disabled={selected >= items.length - 1} onClick={() => move(selected + 1)}><ArrowDown size={16}/></button>
              <button className="btn btn-ghost btn-sm" onClick={() => change(items.filter((_,i) => i !== selected), Math.min(selected, items.length - 2))}><Trash2 size={15}/> Remove card</button>
            </div>
          </>}
        </fieldset>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-ghost" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy || !data} onClick={save}>Save slider</button>
      </div>
    </div>
  </div>
}
