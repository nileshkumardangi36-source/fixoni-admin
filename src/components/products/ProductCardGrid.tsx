import { useAdmin } from '../../adminContext'
import type { Product } from '../../types'
import { Pencil, Trash2 } from 'lucide-react'

type Props = {
  products: Product[]
  selectedIds: Set<string>
  onToggleSelect: (productId: string) => void
  onSelect: (product: Product) => void
  onDelete: (product: Product) => void
}

export function ProductCardGrid({
  products,
  selectedIds,
  onToggleSelect,
  onSelect,
  onDelete,
}: Props) {
  const { can } = useAdmin()
  if (!products.length) {
    return (
      <div className="empty-state panel">
        <h3>No products yet</h3>
        <p>Add your first product to show it on the customer app homepage.</p>
      </div>
    )
  }

  return (
    <div className="product-card-grid">
      {products.map((product) => {
        const selected = selectedIds.has(product.id)
        const categoryLabel = product.category?.name || product.categoryName || 'Uncategorized'
        const brandLabel = product.brand?.name || product.brandName || ''

        return (
          <article
            className={`product-admin-card${selected ? ' is-selected' : ''}`}
            key={product.id}
          >
            <div className="product-admin-card-image">
              <button
                type="button"
                className="product-admin-card-image-hit"
                disabled={!can('products.edit')} onClick={() => onSelect(product)}
                aria-label={`Edit ${product.name}`}
              >
                {product.images[0] ? (
                  <img src={product.images[0]} alt="" />
                ) : (
                  <div className="image-fallback image-skeleton" aria-hidden>
                    <span className="image-skeleton-shimmer" />
                  </div>
                )}
              </button>
              <span className={`badge ${product.status === 'active' ? 'success' : 'warning'}`}>
                {product.status}
              </span>
              <label hidden={!can('products.delete')} className="product-admin-card-check">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => onToggleSelect(product.id)}
                  aria-label={`Select ${product.name}`}
                />
              </label>
            </div>

            <button type="button" className="product-admin-card-body" disabled={!can('products.edit')} onClick={() => onSelect(product)}>
              <div className="product-admin-card-title">
                <h3 title={product.name}>{product.name}</h3>
              </div>
              <p
                className="product-meta-line"
                title={`${categoryLabel}${brandLabel ? ` · ${brandLabel}` : ''}`}
              >
                {categoryLabel}
                {brandLabel ? ` · ${brandLabel}` : ''}
              </p>
              <strong className="product-admin-card-price">
                ₹{Number(product.price).toLocaleString('en-IN')}
              </strong>
              <p className="product-meta-line">Stock: {product.stock}</p>
            </button>

            <div className="product-admin-card-actions">
              <button
                type="button"
                className="btn btn-card-action"
                disabled={!can('products.edit')} onClick={() => onSelect(product)}
                hidden={!can('products.edit')} title="Edit product"
              >
                <Pencil size={15} strokeWidth={2.25} />
                Edit
              </button>
              <button
                type="button"
                className="btn btn-card-action btn-card-danger"
                onClick={() => onDelete(product)}
                hidden={!can('products.delete')} title="Delete product"
              >
                <Trash2 size={15} strokeWidth={2.25} />
                Delete
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}
