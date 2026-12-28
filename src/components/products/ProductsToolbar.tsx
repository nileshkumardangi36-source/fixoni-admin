import { useAdmin } from '../../adminContext'
import { Filter, Plus, Search, Trash2 } from 'lucide-react'
import type { ProductFilters } from './FilterBottomSheet'

type Props = {
  query: string
  onQueryChange: (value: string) => void
  filters: ProductFilters
  onOpenFilters: () => void
  onAddProduct: () => void
  selectedCount: number
  allSelected: boolean
  hasProducts: boolean
  onToggleSelectAll: () => void
  onBatchDelete: () => void
  batchDeleting?: boolean
}

export function ProductsToolbar({
  query,
  onQueryChange,
  filters,
  onOpenFilters,
  onAddProduct,
  selectedCount,
  allSelected,
  hasProducts,
  onToggleSelectAll,
  onBatchDelete,
  batchDeleting = false,
}: Props) {
  const { can } = useAdmin()
  const activeCount = [filters.category, filters.brand, filters.status].filter(Boolean).length

  return (
    <div className="products-toolbar-wrap">
      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} />
          <input
            className="search"
            placeholder="Search by name, tags, brand, category…"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>
        <button type="button" className="btn btn-ghost filter-trigger" onClick={onOpenFilters}>
          <Filter size={16} />
          Filter
          {activeCount > 0 ? <span className="filter-count">{activeCount}</span> : null}
        </button>
        <button type="button" className="btn btn-primary" hidden={!can('products.edit')} onClick={onAddProduct}>
          <Plus size={16} /> Add New Product
        </button>
      </div>

      {can('products.delete') && hasProducts ? (
        <div className="products-selection-bar">
          <label className="checkbox-row products-select-all">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onToggleSelectAll}
              disabled={batchDeleting}
            />
            <span>{allSelected ? 'Deselect all' : 'Select all'}</span>
          </label>

          {selectedCount > 0 ? (
            <div className="products-selection-actions">
              <span className="products-selection-count">{selectedCount} selected</span>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={onBatchDelete}
                disabled={batchDeleting}
              >
                <Trash2 size={14} strokeWidth={2.25} />
                {batchDeleting ? 'Deleting…' : 'Delete selected'}
              </button>
            </div>
          ) : (
            <span className="products-selection-hint">Select products for batch delete</span>
          )}
        </div>
      ) : null}
    </div>
  )
}
