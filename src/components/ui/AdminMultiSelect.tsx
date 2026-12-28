import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'
import type { AdminSelectOption } from './AdminSelect'

type MenuPos = { top: number; left: number; width: number; maxHeight: number; openUp: boolean }

type Props = {
  values: string[]
  onChange: (next: { values: string[]; allSelected: boolean }) => void
  options: AdminSelectOption[]
  allSelected: boolean
  placeholder?: string
  disabled?: boolean
  'aria-label'?: string
}

export function AdminMultiSelect({
  values,
  onChange,
  options,
  allSelected,
  placeholder = 'Select…',
  disabled = false,
  'aria-label': ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return options
    return options.filter((opt) => opt.label.toLowerCase().includes(needle))
  }, [options, query])

  const label = allSelected
    ? 'All'
    : values.length === 0
      ? placeholder
      : values
          .map((id) => options.find((opt) => opt.value === id)?.label)
          .filter(Boolean)
          .join(', ') || `${values.length} selected`

  function updateMenuPosition() {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const gap = 6
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12
    const spaceAbove = rect.top - gap - 12
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow
    const maxHeight = Math.max(160, Math.min(340, openUp ? spaceAbove : spaceBelow))
    setMenuPos({
      top: openUp ? rect.top - gap : rect.bottom + gap,
      left: rect.left,
      width: Math.max(rect.width, 260),
      maxHeight,
      openUp,
    })
  }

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
      setQuery('')
      return
    }
    const id = window.setTimeout(() => searchRef.current?.focus(), 20)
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
      window.clearTimeout(id)
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function selectAll() {
    onChange({ values: options.map((opt) => opt.value), allSelected: true })
  }

  function toggle(id: string) {
    if (allSelected) {
      const next = options.map((opt) => opt.value).filter((value) => value !== id)
      onChange({ values: next, allSelected: false })
      return
    }
    const has = values.includes(id)
    const next = has ? values.filter((value) => value !== id) : [...values, id]
    if (next.length === 0 || next.length === options.length) {
      selectAll()
      return
    }
    onChange({ values: next, allSelected: false })
  }

  const menu =
    open && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            id={listId}
            className={`admin-select-menu admin-multiselect-menu ${menuPos.openUp ? 'is-up' : ''}`.trim()}
            style={{
              position: 'fixed',
              top: menuPos.openUp ? undefined : menuPos.top,
              bottom: menuPos.openUp ? window.innerHeight - menuPos.top : undefined,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              zIndex: 10050,
            }}
          >
            <div className="admin-select-search-row">
              <Search size={14} aria-hidden />
              <input
                ref={searchRef}
                type="search"
                className="admin-select-search"
                placeholder="Search..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
            </div>
            <button
              type="button"
              className={`admin-select-option ${allSelected ? 'is-selected' : ''}`.trim()}
              onClick={selectAll}
            >
              <span>All</span>
              {allSelected ? <Check size={15} strokeWidth={2.4} aria-hidden /> : null}
            </button>
            {filtered.map((opt) => {
              const isSelected = allSelected || values.includes(opt.value)
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`admin-select-option ${isSelected ? 'is-selected' : ''}`.trim()}
                  onClick={() => toggle(opt.value)}
                >
                  <span>{opt.label}</span>
                  {isSelected ? <Check size={15} strokeWidth={2.4} aria-hidden /> : null}
                </button>
              )
            })}
            {filtered.length === 0 ? <div className="admin-select-empty">No matches</div> : null}
          </div>,
          document.body,
        )
      : null

  return (
    <div
      ref={rootRef}
      className={`admin-select ${open ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''}`.trim()}
    >
      <button
        ref={triggerRef}
        type="button"
        className="admin-select-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev)
        }}
      >
        <span className={`admin-select-value ${allSelected || values.length ? '' : 'is-placeholder'}`.trim()}>
          {label}
        </span>
        <ChevronDown size={16} className="admin-select-chevron" aria-hidden />
      </button>
      {menu}
    </div>
  )
}
