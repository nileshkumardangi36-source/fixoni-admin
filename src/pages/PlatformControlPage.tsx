import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Save, Trash2, Settings, Zap, Shield, Trophy, Target, Layers } from 'lucide-react'
import { fetchAdminServices, updateAdminService } from '../api/services'
import { fetchPlatformSettings, updatePlatformSettings } from '../api/platform'
import { ServicePlatformConfigModal } from '../components/platform/ServicePlatformConfigModal'
import { showToast } from '../components/Toast'
import { AdminSelect } from '../components/ui/AdminSelect'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Drawer } from '../components/ui/Drawer'
import {
  DurationInput,
  InfoCallout,
  WeightSliderGroup,
  SectionAccordion,
  StatusBadge,
  LoadingSkeleton,
  EmptyState,
  ErrorState,
} from '../components/ui/FormComponents'
import {
  WEIGHT_LABELS,
  RELIABILITY_LABELS,
  TIER_MODE_OPTIONS,
  FULFILLMENT_LABELS,
  XP_EVENT_LABELS,
  msToMinutes,
  getLabel,
} from '../utils/displayAdapters'
import type {
  DispatchConfig,
  DispatchTierConfig,
  PlatformGamificationConfig,
  PlatformReliabilityConfig,
  PlatformSettings,
  TechnicianService,
} from '../types'

type TabId = 'services' | 'dispatch' | 'tiers' | 'fulfillment' | 'gamification' | 'reliability'

const TABS: Array<{ id: TabId; label: string; description: string; icon: typeof Settings }> = [
  { id: 'services', label: 'Services', description: 'Per-service dispatch config', icon: Layers },
  { id: 'dispatch', label: 'Dispatch', description: 'Scoring weights', icon: Target },
  { id: 'tiers', label: 'Search Tiers', description: 'Escalation flow', icon: Zap },
  { id: 'fulfillment', label: 'Fulfillment', description: 'Delivery strategy', icon: Settings },
  { id: 'gamification', label: 'Gamification', description: 'XP & levels', icon: Trophy },
  { id: 'reliability', label: 'Reliability', description: 'Reputation scoring', icon: Shield },
]

const PROVIDER_WEIGHT_KEYS = ['distance', 'expertise', 'availability', 'reliability', 'ratingConfidence', 'workload', 'responseBehaviour'] as const
const DELIVERY_WEIGHT_KEYS = ['distance', 'availability', 'reliability', 'workload', 'responseBehaviour'] as const
const RELIABILITY_WEIGHT_KEYS = ['completionRate', 'cancellationRate', 'responseBehaviour', 'punctuality', 'operationalConsistency'] as const

const FULFILLMENT_OPTIONS = [
  { value: 'HOME_VISIT', label: 'Home Visit — provider visits customer' },
  { value: 'CUSTOMER_TO_WORKSHOP', label: 'Repair Pickup & Return' },
  { value: 'WORKSHOP_TO_CUSTOMER', label: 'Workshop + Delivery' },
]

function emptyTier(index: number): DispatchTierConfig {
  return { key: `TIER_${index + 1}`, maxProviders: 5, windowMs: 5 * 60 * 1000, expansion: { mode: 'nearest', radiusKm: 5 } }
}

function cloneDispatch(cfg?: DispatchConfig | null): DispatchConfig {
  return {
    tiers: (cfg?.tiers || []).map((t) => ({ key: t.key, maxProviders: t.maxProviders, windowMs: t.windowMs, expansion: { mode: t.expansion?.mode || 'nearest', radiusKm: t.expansion?.radiusKm } })),
    scoringWeights: { ...(cfg?.scoringWeights || {}), xp: 0, level: 0, streak: 0 },
    maxSearchMs: cfg?.maxSearchMs ?? 40 * 60 * 1000,
    reDispatchCooldownMinutes: cfg?.reDispatchCooldownMinutes ?? 60,
  }
}

function TierEditPanel({ tiers, onChange, label }: { tiers: DispatchTierConfig[]; onChange: (t: DispatchTierConfig[]) => void; label: string }) {
  return (
    <div className="tier-edit-panel">
      <div className="tier-edit-header">
        <h4>{label}</h4>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...tiers, emptyTier(tiers.length)])}><Plus size={14} /> Add tier</button>
      </div>
      <div className="tier-edit-list">
        {tiers.map((tier, index) => {
          const mode = TIER_MODE_OPTIONS.find((m) => m.value === tier.expansion?.mode)
          return (
            <div className="tier-edit-card" key={index}>
              <div className="tier-edit-card-top">
                <span className="tier-step-badge">Tier {index + 1}</span>
                <span className="tier-edit-mode">{mode?.label || 'Nearest'}</span>
                <button type="button" className="icon-btn" disabled={tiers.length <= 1} onClick={() => onChange(tiers.filter((_, i) => i !== index))} aria-label="Remove"><Trash2 size={14} /></button>
              </div>
              <div className="tier-edit-fields">
                <label className="tier-field">
                  <span>Providers</span>
                  <input type="number" min={1} value={tier.maxProviders} onChange={(e) => onChange(tiers.map((t, i) => i === index ? { ...t, maxProviders: Number(e.target.value) || 1 } : t))} />
                </label>
                <label className="tier-field">
                  <span>Wait (min)</span>
                  <input type="number" min={1} value={msToMinutes(tier.windowMs)} onChange={(e) => onChange(tiers.map((t, i) => i === index ? { ...t, windowMs: (Number(e.target.value) || 1) * 60000 } : t))} />
                </label>
                <label className="tier-field">
                  <span>Strategy</span>
                  <AdminSelect value={tier.expansion?.mode || 'nearest'} onChange={(v) => onChange(tiers.map((t, i) => i === index ? { ...t, expansion: { ...t.expansion, mode: v } } : t))} options={TIER_MODE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} />
                </label>
                {tier.expansion?.mode === 'radius' && (
                  <label className="tier-field">
                    <span>Radius (km)</span>
                    <input type="number" min={1} value={tier.expansion.radiusKm ?? ''} onChange={(e) => onChange(tiers.map((t, i) => i === index ? { ...t, expansion: { ...t.expansion, radiusKm: Number(e.target.value) || undefined } } : t))} />
                  </label>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <div className="tier-flow-summary">
        <strong>Search flow:</strong>
        <ol>
          {tiers.map((t, i) => {
            const mode = TIER_MODE_OPTIONS.find((m) => m.value === t.expansion?.mode)
            return <li key={i}>Search {t.maxProviders} {mode?.label.toLowerCase()} providers{t.expansion?.mode === 'radius' ? ` (${t.expansion.radiusKm}km)` : ''} — wait {msToMinutes(t.windowMs)} min</li>
          })}
          <li className="muted-note">No acceptance → expires or re-dispatches</li>
        </ol>
      </div>
    </div>
  )
}

export function PlatformControlPage() {
  const { can } = useAdmin()
  const [tab, setTab] = useState<TabId>('services')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [services, setServices] = useState<TechnicianService[]>([])
  const [configuring, setConfiguring] = useState<TechnicianService | null>(null)
  const [providerDispatch, setProviderDispatch] = useState<DispatchConfig>(cloneDispatch())
  const [deliveryDispatch, setDeliveryDispatch] = useState<DispatchConfig>(cloneDispatch())
  const [reliability, setReliability] = useState<PlatformReliabilityConfig>({ weights: {}, prior: { score: 0.85, strength: 8 } })
  const [gamification, setGamification] = useState<PlatformGamificationConfig>({ xpRules: [], levelThresholds: [], streakRules: {}, antiAbuse: {} })
  const [fulfillmentSavingId, setFulfillmentSavingId] = useState('')
  const [platformFeePercent, setPlatformFeePercent] = useState(30)
  const [confirmFee, setConfirmFee] = useState(false)

  // Drawer states
  const [dispatchDrawer, setDispatchDrawer] = useState(false)
  const [tiersDrawer, setTiersDrawer] = useState(false)
  const [fulfillmentDrawer, setFulfillmentDrawer] = useState(false)
  const [gamificationDrawer, setGamificationDrawer] = useState(false)
  const [reliabilityDrawer, setReliabilityDrawer] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [platformRes, servicesRes] = await Promise.all([fetchPlatformSettings(), fetchAdminServices()])
      const data = platformRes.data
      setProviderDispatch(cloneDispatch(data.providerDispatch))
      setDeliveryDispatch(cloneDispatch(data.deliveryDispatch))
      setReliability({ weights: { ...(data.reliability?.weights || {}) }, prior: { score: data.reliability?.prior?.score ?? 0.85, strength: data.reliability?.prior?.strength ?? 8 } })
      setGamification({ xpRules: (data.gamification?.xpRules || []).map((r) => ({ ...r })), levelThresholds: [...(data.gamification?.levelThresholds || [])], streakRules: { ...(data.gamification?.streakRules || {}) }, antiAbuse: { ...(data.gamification?.antiAbuse || {}) } })
      setPlatformFeePercent(data.fees?.technicianPlatformFeePercent ?? 30)
      setServices(servicesRes.data.items)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load platform settings'
      setError(message)
      showToast(message, 'error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function savePlatform(patch: Partial<{ providerDispatch: DispatchConfig; deliveryDispatch: DispatchConfig; reliability: PlatformReliabilityConfig; gamification: PlatformGamificationConfig; fees: { technicianPlatformFeePercent: number } }>) {
    setSaving(true)
    setError('')
    try {
      const result = await updatePlatformSettings(patch)
      const data = result.data as PlatformSettings
      if (data.providerDispatch) setProviderDispatch(cloneDispatch(data.providerDispatch))
      if (data.deliveryDispatch) setDeliveryDispatch(cloneDispatch(data.deliveryDispatch))
      if (data.reliability) setReliability({ weights: { ...data.reliability.weights }, prior: { ...data.reliability.prior } })
      if (data.gamification) setGamification({ xpRules: (data.gamification.xpRules || []).map((r) => ({ ...r })), levelThresholds: [...(data.gamification.levelThresholds || [])], streakRules: { ...(data.gamification.streakRules || {}) }, antiAbuse: { ...(data.gamification.antiAbuse || {}) } })
      if (data.fees?.technicianPlatformFeePercent != null) setPlatformFeePercent(data.fees.technicianPlatformFeePercent)
      showToast(result.message || 'Settings saved')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save settings'
      setError(message)
      showToast(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function saveFulfillmentType(service: TechnicianService, fulfillmentType: string) {
    setFulfillmentSavingId(service.id)
    try {
      const result = await updateAdminService(service.id, { fulfillmentType })
      setServices((prev) => prev.map((s) => (s.id === service.id ? result.data : s)))
      showToast('Fulfillment updated')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error')
    } finally {
      setFulfillmentSavingId('')
    }
  }

  function setProviderWeight(key: string, decimal: number) {
    setProviderDispatch((prev) => ({ ...prev, scoringWeights: { ...prev.scoringWeights, [key]: decimal, xp: 0, level: 0, streak: 0 } }))
  }
  function setDeliveryWeight(key: string, decimal: number) {
    setDeliveryDispatch((prev) => ({ ...prev, scoringWeights: { ...prev.scoringWeights, [key]: decimal, xp: 0, level: 0, streak: 0 } }))
  }

  const providerWeightTotal = Math.round(PROVIDER_WEIGHT_KEYS.reduce((s, k) => s + (providerDispatch.scoringWeights?.[k] ?? 0), 0) * 100)
  const deliveryWeightTotal = Math.round(DELIVERY_WEIGHT_KEYS.reduce((s, k) => s + (deliveryDispatch.scoringWeights?.[k] ?? 0), 0) * 100)
  const reliabilityTotal = Math.round(RELIABILITY_WEIGHT_KEYS.reduce((s, k) => s + (reliability.weights[k] ?? 0), 0) * 100)

  return (
    <>
      <section className="page-content">
        <div className="platform-tabs">
          {TABS.map((item) => (
            <button key={item.id} type="button" className={`platform-tab ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}>
              <span className="platform-tab-label">{item.label}</span>
              <span className="platform-tab-desc">{item.description}</span>
            </button>
          ))}
        </div>

        {error && <ErrorState message={error} onRetry={load} />}
        {loading && <LoadingSkeleton lines={4} />}

        {/* ═══ Services ═══ */}
        {!loading && tab === 'services' && (
          services.length === 0 ? (
            <EmptyState title="No services" description="Create services first to configure dispatch." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Service</th><th>Fulfillment</th><th>Tiers</th><th>Radius</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s.id}>
                      <td><strong>{s.name}</strong></td>
                      <td><StatusBadge status={FULFILLMENT_LABELS[s.fulfillmentType || 'HOME_VISIT']?.label || 'Home Visit'} variant="info" /></td>
                      <td>{s.dispatchConfig?.tiers?.length || 0}</td>
                      <td>{s.defaultServiceRadiusKm ?? 15} km</td>
                      <td><StatusBadge status={s.isActive ? 'Live' : 'Hidden'} variant={s.isActive ? 'success' : 'neutral'} /></td>
                      <td><button type="button" className="btn btn-ghost btn-sm" hidden={!can('platform.services')} onClick={() => setConfiguring(s)}><Pencil size={13} /> Configure</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* ═══ Dispatch Summary ═══ */}
        {!loading && tab === 'dispatch' && (
          <div className="summary-cards">
            <div className="summary-card" onClick={() => (can('platform.dispatch')) && setDispatchDrawer(true)}>
              <div className="summary-card-header">
                <h3>Provider dispatch scoring</h3>
                <button hidden={!(can('platform.dispatch'))} type="button" className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit</button>
              </div>
              <p className="field-help">How providers are ranked for assignment.</p>
              <div className="summary-card-stats">
                <span>Search: {msToMinutes(providerDispatch.maxSearchMs ?? 0)} min</span>
                <span>Cooldown: {providerDispatch.reDispatchCooldownMinutes} min</span>
                <span className={providerWeightTotal === 100 ? 'stat-ok' : 'stat-warn'}>Weights: {providerWeightTotal}%</span>
              </div>
            </div>
            <div className="summary-card" onClick={() => (can('platform.dispatch')) && setDispatchDrawer(true)}>
              <div className="summary-card-header">
                <h3>Delivery dispatch scoring</h3>
                <button hidden={!(can('platform.dispatch'))} type="button" className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit</button>
              </div>
              <p className="field-help">How delivery partners are ranked for pickup/return.</p>
              <div className="summary-card-stats">
                <span>Search: {msToMinutes(deliveryDispatch.maxSearchMs ?? 0)} min</span>
                <span className={deliveryWeightTotal === 100 ? 'stat-ok' : 'stat-warn'}>Weights: {deliveryWeightTotal}%</span>
              </div>
            </div>
          </div>
        )}

        {/* ═══ Tiers Summary ═══ */}
        {!loading && tab === 'tiers' && (
          <div className="summary-cards">
            <div className="summary-card" onClick={() => (can('platform.dispatch')) && setTiersDrawer(true)}>
              <div className="summary-card-header">
                <h3>Provider search tiers</h3>
                <button hidden={!(can('platform.dispatch'))} type="button" className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit</button>
              </div>
              <p className="field-help">How search expands when no provider accepts.</p>
              <div className="tier-summary-compact">
                {providerDispatch.tiers.map((t, i) => {
                  const mode = TIER_MODE_OPTIONS.find((m) => m.value === t.expansion?.mode)
                  return <span key={i} className="tier-pill">Tier {i+1}: {mode?.label} · {t.maxProviders} max · {msToMinutes(t.windowMs)}m</span>
                })}
              </div>
            </div>
            <div className="summary-card" onClick={() => (can('platform.dispatch')) && setTiersDrawer(true)}>
              <div className="summary-card-header">
                <h3>Delivery search tiers</h3>
                <button hidden={!(can('platform.dispatch'))} type="button" className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit</button>
              </div>
              <p className="field-help">How delivery partner search escalates.</p>
              <div className="tier-summary-compact">
                {deliveryDispatch.tiers.map((t, i) => {
                  const mode = TIER_MODE_OPTIONS.find((m) => m.value === t.expansion?.mode)
                  return <span key={i} className="tier-pill">Tier {i+1}: {mode?.label} · {t.maxProviders} max · {msToMinutes(t.windowMs)}m</span>
                })}
              </div>
            </div>
          </div>
        )}

        {/* ═══ Fulfillment Summary ═══ */}
        {!loading && tab === 'fulfillment' && (
          <div className="summary-cards">
            <div className="summary-card" onClick={() => (can('platform.services') || can('platform.fees')) && setFulfillmentDrawer(true)}>
              <div className="summary-card-header">
                <h3>Platform fee & fulfillment types</h3>
                <button hidden={!(can('platform.services') || can('platform.fees'))} type="button" className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit</button>
              </div>
              <p className="field-help">Technician fee: {platformFeePercent}% · {services.length} services configured</p>
            </div>
          </div>
        )}

        {/* ═══ Gamification Summary ═══ */}
        {!loading && tab === 'gamification' && (
          <div className="summary-cards">
            <div className="summary-card" onClick={() => (can('platform.gamification')) && setGamificationDrawer(true)}>
              <div className="summary-card-header">
                <h3>XP, Levels & Streaks</h3>
                <button hidden={!(can('platform.gamification'))} type="button" className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit</button>
              </div>
              <p className="field-help">Cosmetic gamification — never affects dispatch.</p>
              <div className="summary-card-stats">
                <span>Max XP/booking: {gamification.antiAbuse.maxXpPerBooking ?? '—'}</span>
                <span>Levels: {gamification.levelThresholds.length}</span>
                <span>XP rules: {gamification.xpRules.length}</span>
                <span>Streak grace: {gamification.streakRules.graceDays ?? 0} days</span>
              </div>
            </div>
          </div>
        )}

        {/* ═══ Reliability Summary ═══ */}
        {!loading && tab === 'reliability' && (
          <div className="summary-cards">
            <div className="summary-card" onClick={() => (can('platform.reliability')) && setReliabilityDrawer(true)}>
              <div className="summary-card-header">
                <h3>Reliability scoring</h3>
                <button hidden={!(can('platform.reliability'))} type="button" className="btn btn-ghost btn-sm"><Pencil size={13} /> Edit</button>
              </div>
              <p className="field-help">Operational reputation — feeds provider scoring through reliability feature only.</p>
              <div className="summary-card-stats">
                <span className={reliabilityTotal === 100 ? 'stat-ok' : 'stat-warn'}>Weights: {reliabilityTotal}%</span>
                <span>Prior: {reliability.prior.score} (strength {reliability.prior.strength})</span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ═══════ DISPATCH DRAWER ═══════ */}
      <Drawer open={dispatchDrawer} onClose={() => setDispatchDrawer(false)} title="Dispatch Scoring" subtitle="Provider & delivery ranking weights" width={640}
        footer={<div className="drawer-actions"><button className="btn btn-ghost" onClick={() => setDispatchDrawer(false)}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={() => { void savePlatform({ providerDispatch: { ...providerDispatch, scoringWeights: { ...providerDispatch.scoringWeights, xp: 0, level: 0, streak: 0 } }, deliveryDispatch: { ...deliveryDispatch, scoringWeights: { ...deliveryDispatch.scoringWeights, xp: 0, level: 0, streak: 0 } } }); setDispatchDrawer(false) }}><Save size={14} /> {saving ? 'Saving…' : 'Save'}</button></div>}
      >
        <div className="drawer-form">
          <InfoCallout>XP, Level, and Streak never affect dispatch — they are cosmetic only.</InfoCallout>
          <h4 className="drawer-section-title">Provider dispatch</h4>
          <div className="drawer-field-row">
            <DurationInput label="Max search" description="Total search time" valueMs={providerDispatch.maxSearchMs ?? 0} onChange={(ms) => setProviderDispatch((p) => ({ ...p, maxSearchMs: ms }))} />
            <div className="field"><label>Cooldown</label><p className="field-help">Before re-dispatch</p><div className="duration-input-wrap"><input type="number" min={0} value={providerDispatch.reDispatchCooldownMinutes ?? 60} onChange={(e) => setProviderDispatch((p) => ({ ...p, reDispatchCooldownMinutes: Number(e.target.value) || 0 }))} /><span className="duration-unit">min</span></div></div>
          </div>
          <WeightSliderGroup
            items={PROVIDER_WEIGHT_KEYS.map((k) => ({ key: k, label: WEIGHT_LABELS[k]?.label || k, description: WEIGHT_LABELS[k]?.description || '', value: providerDispatch.scoringWeights?.[k] ?? 0 }))}
            onChange={(k, v) => setProviderWeight(k, v)}
          />
          <h4 className="drawer-section-title">Delivery dispatch</h4>
          <DurationInput label="Max search" description="Total delivery search time" valueMs={deliveryDispatch.maxSearchMs ?? 0} onChange={(ms) => setDeliveryDispatch((p) => ({ ...p, maxSearchMs: ms }))} />
          <WeightSliderGroup
            items={DELIVERY_WEIGHT_KEYS.map((k) => ({ key: k, label: WEIGHT_LABELS[k]?.label || k, description: WEIGHT_LABELS[k]?.description || '', value: deliveryDispatch.scoringWeights?.[k] ?? 0 }))}
            onChange={(k, v) => setDeliveryWeight(k, v)}
          />
        </div>
      </Drawer>

      {/* ═══════ TIERS DRAWER ═══════ */}
      <Drawer open={tiersDrawer} onClose={() => setTiersDrawer(false)} title="Search Tiers" subtitle="Configure how search escalates" width={680}
        footer={<div className="drawer-actions"><button className="btn btn-ghost" onClick={() => setTiersDrawer(false)}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={() => { void savePlatform({ providerDispatch, deliveryDispatch }); setTiersDrawer(false) }}><Save size={14} /> {saving ? 'Saving…' : 'Save tiers'}</button></div>}
      >
        <div className="drawer-form">
          <InfoCallout>When no provider accepts within a tier's window, search expands to the next tier automatically.</InfoCallout>
          <TierEditPanel label="Provider tiers" tiers={providerDispatch.tiers} onChange={(t) => setProviderDispatch((p) => ({ ...p, tiers: t }))} />
          <TierEditPanel label="Delivery tiers" tiers={deliveryDispatch.tiers} onChange={(t) => setDeliveryDispatch((p) => ({ ...p, tiers: t }))} />
        </div>
      </Drawer>

      {/* ═══════ FULFILLMENT DRAWER ═══════ */}
      <Drawer open={fulfillmentDrawer} onClose={() => setFulfillmentDrawer(false)} title="Fulfillment" subtitle="Fee & delivery strategy" width={620}
        footer={<div className="drawer-actions"><button className="btn btn-ghost" onClick={() => setFulfillmentDrawer(false)}>Cancel</button><button className="btn btn-primary" disabled={saving} hidden={!can('platform.fees')} onClick={() => setConfirmFee(true)}><Save size={14} /> Save fee</button></div>}
      >
        <div className="drawer-form">
          <div className="field"><label>Technician platform fee</label><p className="field-help">Deducted from provider earnings on confirmed jobs.</p><div className="duration-input-wrap"><input type="number" min={0} max={100} disabled={!can('platform.fees')} value={platformFeePercent} onChange={(e) => setPlatformFeePercent(Number(e.target.value) || 0)} /><span className="duration-unit">%</span></div></div>
          <h4 className="drawer-section-title">Per-service fulfillment</h4>
          {services.map((service) => (
            <div className="fulfillment-service-row" key={service.id}>
              <div className="fulfillment-service-info"><strong>{service.name}</strong></div>
              <div style={{ minWidth: 240 }}>
                <AdminSelect value={service.fulfillmentType || 'HOME_VISIT'} onChange={(v) => void saveFulfillmentType(service, v)} options={FULFILLMENT_OPTIONS} disabled={!can('platform.services') || fulfillmentSavingId === service.id} />
              </div>
            </div>
          ))}
        </div>
      </Drawer>

      {/* ═══════ GAMIFICATION DRAWER ═══════ */}
      <Drawer open={gamificationDrawer} onClose={() => setGamificationDrawer(false)} title="Gamification" subtitle="XP, levels, streaks (cosmetic only)" width={640}
        footer={<div className="drawer-actions"><button className="btn btn-ghost" onClick={() => setGamificationDrawer(false)}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={() => { void savePlatform({ gamification }); setGamificationDrawer(false) }}><Save size={14} /> {saving ? 'Saving…' : 'Save'}</button></div>}
      >
        <div className="drawer-form">
          <InfoCallout>Gamification is cosmetic — XP and levels never influence dispatch.</InfoCallout>
          <div className="drawer-field-row">
            <div className="field"><label>Max XP per booking</label><input type="number" min={0} value={gamification.antiAbuse.maxXpPerBooking ?? ''} onChange={(e) => setGamification((p) => ({ ...p, antiAbuse: { ...p.antiAbuse, maxXpPerBooking: Number(e.target.value) || 0 } }))} /></div>
            <div className="field"><label>Streak timezone</label><input value={gamification.streakRules.timezone || ''} onChange={(e) => setGamification((p) => ({ ...p, streakRules: { ...p.streakRules, timezone: e.target.value } }))} placeholder="Asia/Kolkata" /></div>
            <div className="field"><label>Grace days</label><input type="number" min={0} value={gamification.streakRules.graceDays ?? 0} onChange={(e) => setGamification((p) => ({ ...p, streakRules: { ...p.streakRules, graceDays: Number(e.target.value) || 0 } }))} /></div>
          </div>
          <h4 className="drawer-section-title">Level thresholds</h4>
          <div className="level-threshold-list">
            {gamification.levelThresholds.map((xp, i) => (
              <div className="level-threshold-row" key={i}>
                <span className="level-badge">Lv {i + 1}</span>
                <input type="number" min={0} value={xp} onChange={(e) => setGamification((p) => ({ ...p, levelThresholds: p.levelThresholds.map((v, idx) => idx === i ? Number(e.target.value) || 0 : v) }))} />
                <span className="muted-note">XP</span>
                <button type="button" className="icon-btn" onClick={() => setGamification((p) => ({ ...p, levelThresholds: p.levelThresholds.filter((_, idx) => idx !== i) }))}><Trash2 size={13} /></button>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setGamification((p) => ({ ...p, levelThresholds: [...p.levelThresholds, (p.levelThresholds[p.levelThresholds.length - 1] || 0) + 500] }))}><Plus size={13} /> Add level</button>
          </div>
          <h4 className="drawer-section-title">XP rules</h4>
          {gamification.xpRules.map((rule, index) => (
            <div className="xp-rule-card" key={index}>
              <div className="drawer-field-row">
                <div className="field"><label>Code</label><input value={rule.code} onChange={(e) => setGamification((p) => ({ ...p, xpRules: p.xpRules.map((r, i) => i === index ? { ...r, code: e.target.value } : r) }))} /></div>
                <div className="field"><label>XP</label><input type="number" value={rule.baseXp} onChange={(e) => setGamification((p) => ({ ...p, xpRules: p.xpRules.map((r, i) => i === index ? { ...r, baseXp: Number(e.target.value) || 0 } : r) }))} /></div>
                <div className="field"><label>Event</label><input value={rule.when?.event || ''} onChange={(e) => setGamification((p) => ({ ...p, xpRules: p.xpRules.map((r, i) => i === index ? { ...r, when: { ...(r.when || {}), event: e.target.value } } : r) }))} /><p className="field-help">{getLabel(XP_EVENT_LABELS, rule.when?.event || '')}</p></div>
              </div>
              <button type="button" className="icon-btn" onClick={() => setGamification((p) => ({ ...p, xpRules: p.xpRules.filter((_, i) => i !== index) }))}><Trash2 size={13} /></button>
            </div>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setGamification((p) => ({ ...p, xpRules: [...p.xpRules, { code: 'NEW_RULE', baseXp: 0, when: { event: 'SERVICE_VERIFIED_COMPLETED' } }] }))}><Plus size={13} /> Add rule</button>
          <div className="review-settings-row">
            <div><strong>Block self-rating XP</strong><p className="field-help">Prevent providers from earning XP on their own rating</p></div>
            <button type="button" className={`toggle-switch ${gamification.antiAbuse.blockSelfRating ? 'on' : ''}`} onClick={() => setGamification((p) => ({ ...p, antiAbuse: { ...p.antiAbuse, blockSelfRating: !p.antiAbuse.blockSelfRating } }))} aria-pressed={Boolean(gamification.antiAbuse.blockSelfRating)}><span className="toggle-knob" /><span className="toggle-label">{gamification.antiAbuse.blockSelfRating ? 'ON' : 'OFF'}</span></button>
          </div>
        </div>
      </Drawer>

      {/* ═══════ RELIABILITY DRAWER ═══════ */}
      <Drawer open={reliabilityDrawer} onClose={() => setReliabilityDrawer(false)} title="Reliability Scoring" subtitle="Operational reputation weights" width={600}
        footer={<div className="drawer-actions"><button className="btn btn-ghost" onClick={() => setReliabilityDrawer(false)}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={() => { void savePlatform({ reliability }); setReliabilityDrawer(false) }}><Save size={14} /> {saving ? 'Saving…' : 'Save'}</button></div>}
      >
        <div className="drawer-form">
          <InfoCallout>Reliability influences provider scoring through the reliability feature only — not XP or gamification.</InfoCallout>
          <WeightSliderGroup
            items={RELIABILITY_WEIGHT_KEYS.map((k) => ({ key: k, label: RELIABILITY_LABELS[k]?.label || k, description: RELIABILITY_LABELS[k]?.description || '', value: reliability.weights[k] ?? 0 }))}
            onChange={(k, v) => setReliability((p) => ({ ...p, weights: { ...p.weights, [k]: v } }))}
          />
          <SectionAccordion title="Advanced — Bayesian prior" subtitle="For new providers with no history">
            <div className="drawer-field-row">
              <div className="field"><label>Prior score (0–1)</label><p className="field-help">Initial assumed reliability</p><input type="number" step={0.01} min={0} max={1} value={reliability.prior.score} onChange={(e) => setReliability((p) => ({ ...p, prior: { ...p.prior, score: Number(e.target.value) || 0 } }))} /></div>
              <div className="field"><label>Prior strength</label><p className="field-help">Virtual observations (5–15 typical)</p><input type="number" min={1} value={reliability.prior.strength} onChange={(e) => setReliability((p) => ({ ...p, prior: { ...p.prior, strength: Number(e.target.value) || 1 } }))} /></div>
            </div>
          </SectionAccordion>
        </div>
      </Drawer>

      {/* ═══════ SERVICE CONFIGURE DRAWER (nested) ═══════ */}
      {configuring && (
        <Drawer open={!!configuring} onClose={() => setConfiguring(null)} title={`Configure — ${configuring.name}`} subtitle="Dispatch, tiers, fulfillment for this service" width={700}>
          <ServicePlatformConfigModal service={configuring} onClose={() => setConfiguring(null)} onSaved={(updated) => { setServices((prev) => prev.map((s) => (s.id === updated.id ? updated : s))); setConfiguring(null) }} />
        </Drawer>
      )}

      {/* Fee confirmation */}
      <ConfirmDialog open={confirmFee} onCancel={() => setConfirmFee(false)} onConfirm={async () => { await savePlatform({ fees: { technicianPlatformFeePercent: platformFeePercent } }); setConfirmFee(false); setFulfillmentDrawer(false) }} title="Update platform fee?" message={`Change technician fee to ${platformFeePercent}%? This affects all future confirmed jobs.`} confirmLabel="Save fee" destructive />
    </>
  )
}
