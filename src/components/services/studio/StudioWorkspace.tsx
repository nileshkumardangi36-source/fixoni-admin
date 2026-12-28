import { ArrowLeftRight, Maximize, Minimize, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'

import type { Panels } from './useStudioPanels'

type Side = 'left' | 'right'
type Widths = Record<Side, number>
const minimum = { left: 168, right: 252 }
const maximum = { left: 420, right: 620 }
const storageKey = 'fixoni.studio.panelWidths.v1'

export function StudioPanelControls({ panels, onChange }: { panels: Panels; onChange: (next: Panels) => void }) {
  const { left, right, focus } = panels

  function toggle(side: Side) {
    const open = !focus && panels[side]
    const name = side === 'left' ? 'service navigation' : 'inspector'
    const label = (open ? 'Collapse ' : 'Expand ') + name
    const Icon = side === 'left'
      ? (open ? PanelLeftClose : PanelLeftOpen)
      : (open ? PanelRightClose : PanelRightOpen)
    return (
      <button type="button" aria-label={label} title={label} aria-expanded={open}
        aria-controls={side === 'left' ? 'studio-navigation' : 'studio-inspector'}
        onClick={() => {
          const next = { left: !focus && left, right: !focus && right, focus: false, [side]: !open }
          onChange(next)
        }}>
        <Icon size={17} aria-hidden="true" />
      </button>
    )
  }

  const focusLabel = focus ? 'Restore panel layout' : 'Use full-width editor'
  const FocusIcon = focus ? Minimize : Maximize
  return (
    <div className="studio-panel-controls" role="group" aria-label="Editor layout">
      {toggle('left')}
      <button type="button" aria-label={focusLabel} title={focusLabel} aria-pressed={focus}
        onClick={() => onChange({ ...panels, focus: !focus })}>
        <FocusIcon size={16} aria-hidden="true" />
      </button>
      {toggle('right')}
    </div>
  )
}

function readWidths(): Partial<Widths> {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}')
    return {
      left: Number.isFinite(saved.left) ? saved.left : undefined,
      right: Number.isFinite(saved.right) ? saved.right : undefined,
    }
  } catch {
    return {}
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)))
}

// Keep the preferred widths separate from the fit on a smaller screen.
function fit(width: number, preferred: Partial<Widths>, panels: Panels) {
  const defaults = width <= 1240 ? { left: 210, right: 270 } : { left: 230, right: 300 }
  const available = width - clamp(width * .45, 480, 600)
  let left = clamp(preferred.left ?? defaults.left, minimum.left, maximum.left)
  let right = clamp(preferred.right ?? defaults.right, minimum.right, maximum.right)
  if (!panels.left || panels.focus) left = 0
  if (!panels.right || panels.focus) right = 0
  if (!left) right = Math.min(right, Math.max(minimum.right, available))
  else if (!right) left = Math.min(left, Math.max(minimum.left, available))
  else if (left + right > available) {
    const spare = Math.max(0, available - minimum.left - minimum.right)
    const share = (left - minimum.left) / (left + right - minimum.left - minimum.right || 1)
    left = minimum.left + Math.round(spare * share)
    right = Math.max(minimum.right, available - left)
  }
  return {
    widths: { left, right },
    defaults,
    limits: {
      left: clamp(available - right, minimum.left, maximum.left),
      right: clamp(available - left, minimum.right, maximum.right),
    },
  }
}

export function StudioWorkspace({ section, panels, children }: {
  section: string
  panels: Panels
  children: [ReactNode, ReactNode, ReactNode]
}) {
  const workspace = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(() => window.innerWidth)
  const [preferred, setPreferred] = useState(readWidths)
  const drag = useRef<{ id: number; start: number; size: number; original: Partial<Widths> } | null>(null)
  const [active, setActive] = useState<Side | null>(null)
  const { widths, defaults, limits } = fit(width, preferred, panels)

  useLayoutEffect(() => {
    const node = workspace.current!
    const measure = () => setWidth(node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const node = workspace.current!
    node.querySelector('.studio-editor')?.scrollTo(0, 0)
    node.querySelector('.studio-inspector')?.scrollTo(0, 0)
  }, [section])

  function resize(side: Side, value: number, commit: boolean) {
    const next = {
      ...preferred,
      ...(widths.left && widths.right ? widths : {}),
      [side]: clamp(value, minimum[side], limits[side]),
    }
    setPreferred(next)
    if (commit) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch { /* Keep resizing available when storage is disabled. */ }
    }
  }

  function handle(side: Side) {
    const direction = side === 'left' ? 1 : -1
    const label = side === 'left' ? 'Resize service navigation' : 'Resize inspector'
    function move(event: PointerEvent<HTMLDivElement>, commit = false) {
      const target = event.currentTarget
      target.style.setProperty('--grip-y', (event.clientY - target.getBoundingClientRect().top) + 'px')
      const start = drag.current
      if (start?.id !== event.pointerId || !target.hasPointerCapture(event.pointerId)) return
      resize(side, start.size + direction * (event.clientX - start.start), commit)
      if (commit) {
        drag.current = null
        setActive(null)
      }
    }
    return (
      <div
        className={`studio-splitter is-${side}${active === side ? ' is-dragging' : ''}`}
        role="separator" aria-orientation="vertical" aria-label={label}
        aria-controls={side === 'left' ? 'studio-navigation' : 'studio-inspector'}
        aria-valuemin={minimum[side]} aria-valuemax={limits[side]}
        aria-valuenow={widths[side]} aria-valuetext={widths[side] + ' pixels'}
        tabIndex={0}
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary || drag.current) return
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, start: event.clientX, size: widths[side], original: preferred }
          setActive(side)
        }}
        onPointerEnter={event => move(event)}
        onPointerMove={event => move(event)}
        onPointerUp={event => move(event, true)}
        onLostPointerCapture={event => {
          if (drag.current?.id !== event.pointerId) return
          setPreferred(drag.current.original)
          drag.current = null
          setActive(null)
        }}
        onDoubleClick={() => resize(side, defaults[side], true)}
        onKeyDown={event => {
          const step = (event.shiftKey ? 40 : 10) * direction
          const keys: Record<string, number> = {
            ArrowLeft: widths[side] - step, ArrowRight: widths[side] + step,
            Home: minimum[side], End: limits[side], Enter: defaults[side],
          }
          if (!(event.key in keys)) return
          event.preventDefault()
          resize(side, keys[event.key], true)
        }}
      >
        <span><ArrowLeftRight size={15} aria-hidden="true" /></span>
      </div>
    )
  }

  return (
    <div ref={workspace} className={active ? 'studio-workspace is-resizing' : 'studio-workspace'}
      data-nav={widths.left ? 'open' : 'closed'} data-inspector={widths.right ? 'open' : 'closed'}
      style={{ '--nav-width': widths.left + 'px', '--inspector-width': widths.right + 'px' } as CSSProperties}>
      {children[0]}
      {handle('left')}
      {children[1]}
      {handle('right')}
      {children[2]}
    </div>
  )
}
