import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { updateAdminService } from '../../api/services'
import { showToast } from '../Toast'
import { AdminSelect } from '../ui/AdminSelect'
import { DurationInput, InfoCallout, SectionAccordion } from '../ui/FormComponents'
import {
  WEIGHT_LABELS,
  FULFILLMENT_LABELS,
  FLAG_LABELS,
  TIER_MODE_OPTIONS,
} from '../../utils/displayAdapters'
import type { DispatchConfig, DispatchTierConfig, TechnicianService } from '../../types'

const FULFILLMENT_OPTIONS = [
  { value: 'HOME_VISIT', label: 'Home Visit — provider visits customer' },
  { value: 'CUSTOMER_TO_WORKSHOP', label: 'Repair Pickup & Return — pickup → repair → return' },
  { value: 'WORKSHOP_TO_CUSTOMER', label: 'Workshop + Delivery — workshop build → deliver' },
]

const FLAG_KEYS = [
  'requiresDelivery', 'requiresCustomerPickup', 'requiresReturnDelivery', 'requiresInspection', 'requiresApproval',
] as const

const WEIGHT_KEYS = [
  'distance', 'expertise', 'availability', 'reliability', 'ratingConfidence', 'workload', 'responseBehaviour',
] as const

type Props = {
  service: TechnicianService
  onClose: () => void
  onSaved: (service: TechnicianService) => void
}

function emptyTier(index: number): DispatchTierConfig {
  return { key: `TIER_${index + 1}`, maxProviders: 5, windowMs: 5 * 60 * 1000, expansion: { mode: 'nearest', radiusKm: 5 } }
}

export function ServicePlatformConfigModal({ service, onClose, onSaved }: Props) {
  const [fulfillmentType, setFulfillmentType] = useState(service.fulfillmentType || 'HOME_VISIT')
  const [flags, setFlags] = useState<Record<string, boolean>>(() => {
    const src = service.fulfillmentFlags || {}
    const next: Record<string, boolean> = {}
    for (const key of FLAG_KEYS) next[key] = Boolean(src[key])
    return next
  })
  const [radiusKm, setRadiusKm] = useState(service.defaultServiceRadiusKm ?? 15)
  const [maxSearchMs, setMaxSearchMs] = useState(service.dispatchConfig?.maxSearchMs ?? 40 * 60 * 1000)
  const [cooldown, setCooldown] = useState(service.dispatchConfig?.reDispatchCooldownMinutes ?? 60)
  const [weights, setWeights] = useState<Record<string, number>>(() => {
    const src = service.dispatchConfig?.scoringWeights || {}
    const next: Record<string, number> = {}
    for (const key of WEIGHT_KEYS) next[key] = src[key] ?? 0
    return next
  })
  const [tiers, setTiers] = useState<DispatchTierConfig[]>(
    service.dispatchConfig?.tiers?.length
      ? service.dispatchConfig.tiers.map((t) => ({ key: t.key, maxProviders: t.maxProviders, windowMs: t.windowMs, expansion: { mode: t.expansion?.mode || 'nearest', radiusKm: t.expansion?.radiusKm } }))
      : [emptyTier(0)],
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const scoringWeights: Record<string, number> = { xp: 0, level: 0, streak: 0 }
      for (const key of WEIGHT_KEYS) {
        if (Number.isFinite(weights[key]) && weights[key] >= 0) scoringWeights[key] = weights[key]
      }
      const dispatchConfig: DispatchConfig = {
        tiers: tiers.map((t, i) => ({
          key: t.key.trim() || `TIER_${i + 1}`,
          maxProviders: Math.max(1, Math.floor(t.maxProviders || 1)),
          windowMs: Math.max(1000, Math.floor(t.windowMs || 60_000)),
          expansion: { mode: t.expansion?.mode || 'nearest', ...(t.expansion?.radiusKm != null ? { radiusKm: Number(t.expansion.radiusKm) } : {}) },
        })),
        scoringWeights,
        maxSearchMs: Math.max(60_000, Math.floor(maxSearchMs || 60_000)),
        reDispatchCooldownMinutes: Math.max(0, Math.floor(cooldown || 0)),
      }
      const result = await updateAdminService(service.id, {
        fulfillmentType,
        fulfillmentFlags: flags,
        defaultServiceRadiusKm: Math.max(1, radiusKm || 15),
        dispatchConfig,
      })
      onSaved(result.data)
      showToast('Service platform settings saved')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Save failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="drawer-form">
      {error && <p className="form-error">{error}</p>}

      <SectionAccordion title="Fulfillment & Service Area" defaultOpen>
        <div className="form-grid-2">
          <div className="field">
            <label>Fulfillment type</label>
            <p className="field-help">{FULFILLMENT_LABELS[fulfillmentType]?.description}</p>
            <AdminSelect value={fulfillmentType} onChange={setFulfillmentType} options={FULFILLMENT_OPTIONS} />
          </div>
          <div className="field">
            <label>Default service radius</label>
            <p className="field-help">Maximum distance (km) for provider search</p>
            <div className="duration-input-wrap">
              <input type="number" min={1} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value) || 15)} />
              <span className="duration-unit">km</span>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <label style={{ fontWeight: 500, fontSize: '0.9rem' }}>Fulfillment flags</label>
          <p className="field-help">Enable workflow steps required for this service</p>
          <div className="flag-cards">
            {FLAG_KEYS.map((key) => (
              <label key={key} className={`flag-card ${flags[key] ? 'active' : ''}`}>
                <input type="checkbox" checked={flags[key]} onChange={() => setFlags((prev) => ({ ...prev, [key]: !prev[key] }))} />
                <div>
                  <strong>{FLAG_LABELS[key]?.label || key}</strong>
                  <span>{FLAG_LABELS[key]?.description}</span>
                </div>
              </label>
            ))}
          </div>
        </div>
      </SectionAccordion>

      <SectionAccordion title="Search Behaviour" defaultOpen>
        <div className="form-grid-2">
          <DurationInput label="Maximum search duration" description="Total time to find a provider before giving up" valueMs={maxSearchMs} onChange={setMaxSearchMs} />
          <div className="field">
            <label>Re-dispatch cooldown</label>
            <p className="field-help">Wait time before re-dispatching</p>
            <div className="duration-input-wrap">
              <input type="number" min={0} value={cooldown} onChange={(e) => setCooldown(Number(e.target.value) || 0)} />
              <span className="duration-unit">minutes</span>
            </div>
          </div>
        </div>
      </SectionAccordion>

      <SectionAccordion title="Provider Ranking Weights" subtitle="How providers are scored and ranked">
        <InfoCallout>XP, Level, and Streak are always 0 — they never affect dispatch.</InfoCallout>
        <div className="weight-items" style={{ marginTop: 12 }}>
          {WEIGHT_KEYS.map((key) => (
            <div className="weight-item" key={key}>
              <div className="weight-item-header">
                <span className="weight-item-label">{WEIGHT_LABELS[key]?.label || key}</span>
                <span className="weight-item-pct">{Math.round((weights[key] || 0) * 100)}%</span>
              </div>
              <p className="field-help">{WEIGHT_LABELS[key]?.description}</p>
              <input type="range" min={0} max={100} value={Math.round((weights[key] || 0) * 100)} onChange={(e) => setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) / 100 }))} />
            </div>
          ))}
        </div>
      </SectionAccordion>

      <SectionAccordion title="Search Tiers" subtitle="How search expands if no one accepts">
        <div className="tier-cards">
          {tiers.map((tier, index) => (
            <div className="tier-card" key={`t-${index}`}>
              <div className="tier-card-header">
                <span className="tier-card-step">Tier {index + 1}</span>
                <button type="button" className="icon-btn" aria-label="Remove tier" disabled={tiers.length <= 1} onClick={() => setTiers((prev) => prev.filter((_, i) => i !== index))}><Trash2 size={14} /></button>
              </div>
              <div className="tier-card-fields">
                <div className="field">
                  <label>Max providers</label>
                  <input type="number" min={1} value={tier.maxProviders} onChange={(e) => setTiers((prev) => prev.map((t, i) => i === index ? { ...t, maxProviders: Number(e.target.value) || 1 } : t))} />
                </div>
                <DurationInput label="Wait for acceptance" valueMs={tier.windowMs} onChange={(ms) => setTiers((prev) => prev.map((t, i) => i === index ? { ...t, windowMs: ms } : t))} />
                <div className="field">
                  <label>Strategy</label>
                  <AdminSelect value={tier.expansion?.mode || 'nearest'} onChange={(v) => setTiers((prev) => prev.map((t, i) => i === index ? { ...t, expansion: { ...t.expansion, mode: v } } : t))} options={TIER_MODE_OPTIONS.map((o) => ({ value: o.value, label: `${o.label} — ${o.description}` }))} />
                </div>
                {tier.expansion?.mode === 'radius' && (
                  <div className="field">
                    <label>Radius (km)</label>
                    <input type="number" min={1} value={tier.expansion.radiusKm ?? ''} onChange={(e) => setTiers((prev) => prev.map((t, i) => i === index ? { ...t, expansion: { ...t.expansion, radiusKm: e.target.value === '' ? undefined : Number(e.target.value) } } : t))} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-ghost" style={{ marginTop: 8 }} onClick={() => setTiers((prev) => [...prev, emptyTier(prev.length)])}><Plus size={14} /> Add tier</button>
      </SectionAccordion>

      <div className="drawer-form-footer">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
      </div>
    </form>
  )
}
