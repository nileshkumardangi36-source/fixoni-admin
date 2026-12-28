import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { Brand, Category } from '../../types'

export type ProductFilters = {
  category: string
  brand: string
  status: '' | 'active' | 'draft'
}

type Props = {
  open: boolean
  onClose: () => void
  filters: ProductFilters
  onApply: (filters: ProductFilters) => void
  categories: Category[]
  brands: Brand[]
}

export function FilterBottomSheet({
  open,
  onClose,
  filters,
  onApply,
  categories,
  brands,
}: Props) {
  const [draft, setDraft] = useState<ProductFilters>(filters)

  useEffect(() => {
    if (open) setDraft(filters)
  }, [open, filters])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  function toggleCategory(id: string) {
    setDraft((prev) => ({
      ...prev,
      category: prev.category === id ? '' : id,
    }))
  }

  function toggleBrand(id: string) {
    setDraft((prev) => ({
      ...prev,
      brand: prev.brand === id ? '' : id,
    }))
  }

  function setStatus(status: ProductFilters['status']) {
    setDraft((prev) => ({ ...prev, status }))
  }

  return (
    <div className="sheet-overlay">
      <div
        className="filter-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Product filters"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3>Filters</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close filters">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-body">
          <section className="filter-section">
            <div className="filter-section-title">
              <h4>Status</h4>
              {draft.status ? (
                <button type="button" className="text-link" onClick={() => setStatus('')}>
                  Clear
                </button>
              ) : null}
            </div>
            <div className="filter-chip-grid">
              {(
                [
                  { value: '', label: 'All' },
                  { value: 'active', label: 'Active' },
                  { value: 'draft', label: 'Drafted' },
                ] as const
              ).map((option) => (
                <button
                  key={option.label}
                  type="button"
                  className={`filter-chip ${draft.status === option.value ? 'active' : ''}`}
                  onClick={() => setStatus(option.value)}
                >
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="filter-section">
            <div className="filter-section-title">
              <h4>Categories</h4>
              {draft.category ? (
                <button type="button" className="text-link" onClick={() => setDraft((p) => ({ ...p, category: '' }))}>
                  Clear
                </button>
              ) : null}
            </div>
            <div className="filter-chip-grid">
              <button
                type="button"
                className={`filter-chip ${!draft.category ? 'active' : ''}`}
                onClick={() => setDraft((p) => ({ ...p, category: '' }))}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`filter-chip ${draft.category === cat.id ? 'active' : ''}`}
                  onClick={() => toggleCategory(cat.id)}
                >
                  {cat.image ? <img src={cat.image} alt="" /> : null}
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="filter-section">
            <div className="filter-section-title">
              <h4>Brands</h4>
              {draft.brand ? (
                <button type="button" className="text-link" onClick={() => setDraft((p) => ({ ...p, brand: '' }))}>
                  Clear
                </button>
              ) : null}
            </div>
            <div className="filter-chip-grid">
              <button
                type="button"
                className={`filter-chip ${!draft.brand ? 'active' : ''}`}
                onClick={() => setDraft((p) => ({ ...p, brand: '' }))}
              >
                All
              </button>
              {brands.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  className={`filter-chip ${draft.brand === brand.id ? 'active' : ''}`}
                  onClick={() => toggleBrand(brand.id)}
                >
                  {brand.image ? <img src={brand.image} alt="" /> : null}
                  <span>{brand.name}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="sheet-footer">
          <button
            type="button"
            className="btn btn-ghost sheet-footer-btn"
            onClick={() => setDraft({ category: '', brand: '', status: '' })}
          >
            Clear all
          </button>
          <button
            type="button"
            className="btn btn-primary sheet-footer-btn"
            onClick={() => {
              onApply(draft)
              onClose()
            }}
          >
            Apply filters
          </button>
        </div>
      </div>
    </div>
  )
}
