import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { lockOverlayScroll } from './overlayScrollLock'

let openCount = 0

type Props = {
  open: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  width?: number
  loading?: boolean
  className?: string
  nested?: boolean
  /** Default right; use left for booking details. */
  side?: 'left' | 'right'
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 600,
  loading,
  className = '',
  nested,
  side = 'right',
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const level = useRef(0)

  useEffect(() => {
    let unlock: (() => void) | undefined
    if (open) {
      openCount++
      level.current = openCount
      previousFocus.current = document.activeElement as HTMLElement
      unlock = lockOverlayScroll()
      requestAnimationFrame(() => panelRef.current?.focus())
    }
    return () => {
      if (open) {
        openCount--
        if (openCount <= 0) {
          openCount = 0
        }
        previousFocus.current?.focus()
        unlock?.()
      }
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (level.current !== openCount) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button:enabled, [href], input:enabled, select:enabled, textarea:enabled, [tabindex]:not([tabindex="-1"])',
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  const zBase = nested ? 9200 : 9000
  const offsetRight = nested ? 0 : 0

  return createPortal(
    <div
      className={`drawer-backdrop ${nested ? 'drawer-backdrop--nested' : ''} ${
        side === 'left' ? 'drawer-backdrop--left' : ''
      }`}
      style={{ zIndex: zBase }}
    >
      <div
        ref={panelRef}
        className={`drawer-panel ${side === 'left' ? 'drawer-panel--left' : ''} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        style={{
          maxWidth: width,
          ...(side === 'left' ? { left: 0, right: 'auto' } : { right: offsetRight }),
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="drawer-header">
            <div>
              <h2 className="drawer-title">{title}</h2>
              {subtitle && <p className="drawer-subtitle">{subtitle}</p>}
            </div>
            <button className="icon-btn" onClick={onClose} aria-label="Close" disabled={loading}>
              <X size={20} />
            </button>
          </div>
        )}
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
