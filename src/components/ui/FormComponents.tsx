import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Info, AlertTriangle } from 'lucide-react'

// ─── DurationInput ─────────────────────────────────────────────────
type DurationProps = {
  label: string
  description?: string
  valueMs: number
  onChange: (ms: number) => void
  unit?: 'minutes' | 'seconds'
}

export function DurationInput({ label, description, valueMs, onChange, unit = 'minutes' }: DurationProps) {
  const divisor = unit === 'minutes' ? 60000 : 1000
  const display = Math.round(valueMs / divisor)
  return (
    <div className="field">
      <label>{label}</label>
      {description && <p className="field-help">{description}</p>}
      <div className="duration-input-wrap">
        <input
          type="number"
          min={0}
          value={display}
          onChange={(e) => onChange(Number(e.target.value) * divisor)}
        />
        <span className="duration-unit">{unit}</span>
      </div>
    </div>
  )
}

// ─── WeightSliderGroup ─────────────────────────────────────────────
type WeightItem = { key: string; label: string; description: string; value: number }

type WeightGroupProps = {
  items: WeightItem[]
  onChange: (key: string, decimal: number) => void
  infoNote?: string
}

export function WeightSliderGroup({ items, onChange, infoNote }: WeightGroupProps) {
  const total = items.reduce((sum, i) => sum + i.value, 0)
  const totalPercent = Math.round(total * 100)
  const isValid = totalPercent === 100

  return (
    <div className="weight-group">
      {infoNote && <InfoCallout>{infoNote}</InfoCallout>}
      <div className="weight-total-bar">
        <span>Total weight</span>
        <span className={`weight-total-value ${isValid ? 'valid' : 'invalid'}`}>
          {totalPercent}%{' '}
          {isValid ? '✓' : <span className="weight-warn">must equal 100%</span>}
        </span>
      </div>
      <div className="weight-items">
        {items.map((item) => (
          <div className="weight-item" key={item.key}>
            <div className="weight-item-header">
              <span className="weight-item-label">{item.label}</span>
              <span className="weight-item-pct">{Math.round(item.value * 100)}%</span>
            </div>
            <p className="field-help">{item.description}</p>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(item.value * 100)}
              onChange={(e) => onChange(item.key, Number(e.target.value) / 100)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── InfoCallout ───────────────────────────────────────────────────
type InfoCalloutProps = { children: ReactNode; variant?: 'info' | 'warning' }

export function InfoCallout({ children, variant = 'info' }: InfoCalloutProps) {
  return (
    <div className={`info-callout info-callout--${variant}`}>
      {variant === 'info' ? <Info size={16} /> : <AlertTriangle size={16} />}
      <span>{children}</span>
    </div>
  )
}

// ─── SectionAccordion ──────────────────────────────────────────────
type AccordionProps = { title: string; subtitle?: string; defaultOpen?: boolean; children: ReactNode }

export function SectionAccordion({ title, subtitle, defaultOpen = false, children }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={`section-accordion ${open ? 'open' : ''}`}>
      <button className="section-accordion-trigger" onClick={() => setOpen(!open)} type="button">
        <div>
          <span className="section-accordion-title">{title}</span>
          {subtitle && <span className="section-accordion-subtitle">{subtitle}</span>}
        </div>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && <div className="section-accordion-content">{children}</div>}
    </div>
  )
}

// ─── StatusBadge ───────────────────────────────────────────────────
type BadgeProps = { status: string; variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }

export function StatusBadge({ status, variant = 'neutral' }: BadgeProps) {
  return <span className={`status-badge badge--${variant}`}>{status}</span>
}

// ─── LoadingSkeleton ───────────────────────────────────────────────
export function LoadingSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div className="loading-skeleton">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton-line" style={{ width: `${70 + Math.random() * 30}%` }} />
      ))}
    </div>
  )
}

// ─── EmptyState ────────────────────────────────────────────────────
type EmptyProps = { icon?: ReactNode; title: string; description?: string; action?: ReactNode }

export function EmptyState({ icon, title, description, action }: EmptyProps) {
  return (
    <div className="empty-state-card">
      {icon && <div className="empty-state-icon">{icon}</div>}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  )
}

// ─── ErrorState ────────────────────────────────────────────────────
type ErrorProps = { message: string; onRetry?: () => void }

export function ErrorState({ message, onRetry }: ErrorProps) {
  return (
    <div className="error-state-card">
      <AlertTriangle size={24} />
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}
