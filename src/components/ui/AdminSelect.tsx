import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'

export type AdminSelectOption = {
  value: string
  label: string
  disabled?: boolean
}

type Props = {
  value: string
  onChange: (value: string) => void
  options: AdminSelectOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
  /** Accessible name for the control */
  'aria-label'?: string
  /** Style each option row (e.g. preview fonts in their own typeface) */
  getOptionStyle?: (option: AdminSelectOption) => CSSProperties | undefined
  /** Style the closed trigger value */
  getTriggerStyle?: (option: AdminSelectOption | undefined) => CSSProperties | undefined
  searchable?: boolean
  /**
   * Live preview while the menu is open.
   * Called with the hovered option value, or `null` when preview should reset
   * (mouse leave / close without committing).
   */
  onPreview?: (value: string | null) => void
}

type MenuPos = { top: number; left: number; width: number; maxHeight: number; openUp: boolean }

export function AdminSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
  getOptionStyle,
  getTriggerStyle,
  onPreview,
  searchable = true,
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLUListElement>(null)
  const listId = useId()
  const searchId = useId()
  const previewingRef = useRef(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const selected = options.find((opt) => opt.value === value)
  const filtered = searchable
    ? options.filter((opt) => {
        const needle = query.trim().toLowerCase()
        if (!needle) return true
        return opt.label.toLowerCase().includes(needle)
      })
    : options

  function updateMenuPosition() {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const gap = 6
    const preferredMax = searchable ? 320 : 260
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12
    const spaceAbove = rect.top - gap - 12
    const openUp = spaceBelow < 160 && spaceAbove > spaceBelow
    const maxHeight = Math.max(120, Math.min(preferredMax, openUp ? spaceAbove : spaceBelow))
    setMenuPos({
      top: openUp ? rect.top - gap : rect.bottom + gap,
      left: rect.left,
      width: rect.width,
      maxHeight,
      openUp,
    })
  }

  function clearPreview() {
    if (!previewingRef.current) return
    previewingRef.current = false
    onPreview?.(null)
  }

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    const id = window.setTimeout(() => searchRef.current?.focus(), 20)
    return () => window.clearTimeout(id)
  }, [open])

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null)
      return
    }
    updateMenuPosition()
    function onReposition() {
      updateMenuPosition()
    }
    window.addEventListener('resize', onReposition)
    window.addEventListener('scroll', onReposition, true)
    return () => {
      window.removeEventListener('resize', onReposition)
      window.removeEventListener('scroll', onReposition, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) {
      clearPreview()
      return
    }
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node
      if (rootRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onPreview])

  const menu =
    open && menuPos
      ? createPortal(
          <ul
            ref={menuRef}
            id={listId}
            className={`admin-select-menu ${menuPos.openUp ? 'is-up' : ''}`.trim()}
            role="listbox"
            aria-label={ariaLabel || placeholder}
            style={{
              position: 'fixed',
              top: menuPos.openUp ? undefined : menuPos.top,
              bottom: menuPos.openUp ? window.innerHeight - menuPos.top : undefined,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              zIndex: 10050,
            }}
            onMouseLeave={() => clearPreview()}
          >
            {searchable ? (
              <li role="none" className="admin-select-search-row">
                <Search size={14} aria-hidden />
                <input
                  ref={searchRef}
                  id={searchId}
                  type="search"
                  className="admin-select-search"
                  placeholder="Search..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  autoComplete="off"
                />
              </li>
            ) : null}
            {filtered.length === 0 ? (
              <li className="admin-select-empty">No matches</li>
            ) : (
              filtered.map((opt) => {
              const isSelected = opt.value === value
              return (
                <li key={`${opt.value || 'empty'}-${opt.label}`} role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    className={`admin-select-option ${isSelected ? 'is-selected' : ''}`.trim()}
                    style={getOptionStyle?.(opt)}
                    onMouseEnter={() => {
                      if (opt.disabled || !onPreview) return
                      previewingRef.current = true
                      onPreview(opt.value)
                    }}
                    onClick={() => {
                      if (opt.disabled) return
                      previewingRef.current = false
                      onChange(opt.value)
                      setOpen(false)
                    }}
                  >
                    <span>{opt.label}</span>
                    {isSelected ? <Check size={15} strokeWidth={2.4} aria-hidden /> : null}
                  </button>
                </li>
              )
              })
            )}
          </ul>,
          document.body,
        )
      : null

  return (
    <div
      ref={rootRef}
      className={`admin-select ${open ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''} ${className}`.trim()}
    >
      <button
        ref={triggerRef}
        type="button"
        className="admin-select-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev)
        }}
      >
        <span
          className={`admin-select-value ${selected ? '' : 'is-placeholder'}`.trim()}
          style={getTriggerStyle?.(selected)}
        >
          {selected?.label || placeholder}
        </span>
        <ChevronDown size={16} className="admin-select-chevron" aria-hidden />
      </button>
      {menu}
    </div>
  )
}
