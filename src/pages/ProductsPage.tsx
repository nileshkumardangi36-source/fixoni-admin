import { useAdmin } from '../adminContext'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchBrands } from '../api/brands'
import { fetchCategories } from '../api/categories'
import {
  createGlobalCoupon,
  updateGlobalCoupon,
  type GlobalCoupon,
  type GlobalCouponInput,
} from '../api/coupons'
import {
  createProduct,
  deleteProduct,
  deleteProducts,
  fetchProduct,
  fetchProductTags,
  fetchProducts,
  updateProduct,
} from '../api/products'
import { FilterBottomSheet, type ProductFilters } from '../components/products/FilterBottomSheet'
import { BrandsManageModal } from '../components/products/BrandsManageModal'
import { CategoriesManageModal } from '../components/products/CategoriesManageModal'
import { GlobalCouponFormModal } from '../components/products/GlobalCouponFormModal'
import { GlobalCouponListModal } from '../components/products/GlobalCouponListModal'
import { ProductCardGrid } from '../components/products/ProductCardGrid'
import { ProductFormModal } from '../components/products/ProductFormModal'
import { ProductsToolbar } from '../components/products/ProductsToolbar'
import {
  CREATE_COUPON_EVENT,
  VIEW_BRANDS_EVENT,
  VIEW_CATEGORIES_EVENT,
  VIEW_COUPONS_EVENT,
} from '../layouts/AdminLayout'
import type { Brand, Category, Product, ProductInput } from '../types'

export function ProductsPage() {
  const { can } = useAdmin()
  const [searchParams, setSearchParams] = useSearchParams()
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [filters, setFilters] = useState<ProductFilters>({
    category: '',
    brand: '',
    status: '',
  })
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [couponModalOpen, setCouponModalOpen] = useState(false)
  const [couponListOpen, setCouponListOpen] = useState(false)
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false)
  const [brandsModalOpen, setBrandsModalOpen] = useState(false)
  const [editingCoupon, setEditingCoupon] = useState<GlobalCoupon | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [batchDeleting, setBatchDeleting] = useState(false)

  useEffect(() => {
    function onCreateCoupon() {
      setEditingCoupon(null)
      setCouponListOpen(false)
      setCouponModalOpen(true)
    }
    function onViewCoupons() {
      setCouponModalOpen(false)
      setEditingCoupon(null)
      setCouponListOpen(true)
    }
    function onViewCategories() {
      setBrandsModalOpen(false)
      setCategoriesModalOpen(true)
    }
    function onViewBrands() {
      setCategoriesModalOpen(false)
      setBrandsModalOpen(true)
    }
    window.addEventListener(CREATE_COUPON_EVENT, onCreateCoupon)
    window.addEventListener(VIEW_COUPONS_EVENT, onViewCoupons)
    window.addEventListener(VIEW_CATEGORIES_EVENT, onViewCategories)
    window.addEventListener(VIEW_BRANDS_EVENT, onViewBrands)
    return () => {
      window.removeEventListener(CREATE_COUPON_EVENT, onCreateCoupon)
      window.removeEventListener(VIEW_COUPONS_EVENT, onViewCoupons)
      window.removeEventListener(VIEW_CATEGORIES_EVENT, onViewCategories)
      window.removeEventListener(VIEW_BRANDS_EVENT, onViewBrands)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300)
    return () => window.clearTimeout(timer)
  }, [query])

  const loadMeta = useCallback(async () => {
    const [cats, brandList, tagList] = await Promise.all([
      fetchCategories(),
      fetchBrands(),
      fetchProductTags(),
    ])
    setCategories(cats.data.items)
    setBrands(brandList.data.items)
    setTags(tagList.data.items)
  }, [])

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await fetchProducts({
        q: debouncedQuery || undefined,
        category: filters.category || undefined,
        brand: filters.brand || undefined,
        status: filters.status || undefined,
        limit: 200,
      })
      setProducts(result.data.items)
      setSelectedIds((prev) => {
        if (!prev.size) return prev
        const next = new Set<string>()
        for (const item of result.data.items) {
          if (prev.has(item.id)) next.add(item.id)
        }
        return next.size === prev.size ? prev : next
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products')
    } finally {
      setLoading(false)
    }
  }, [debouncedQuery, filters])

  useEffect(() => {
    loadMeta().catch((err) => {
      setError(err instanceof Error ? err.message : 'Failed to load catalog meta')
    })
  }, [loadMeta])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const openedEditRef = useRef<string | null>(null)

  useEffect(() => {
    const editId = searchParams.get('edit')
    if (!can('products.edit') || !editId || openedEditRef.current === editId) return
    openedEditRef.current = editId

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('edit')
        return next
      },
      { replace: true },
    )

    fetchProduct(editId)
      .then((result) => {
        setEditing(result.data)
        setModalOpen(true)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Could not open product')
        openedEditRef.current = null
      })
  }, [searchParams, setSearchParams, can])

  function closeModal() {
    setModalOpen(false)
    setEditing(null)
    openedEditRef.current = null
  }

  async function handleCreate(payload: ProductInput) {
    const result = await createProduct(payload)
    return result.data
  }

  async function handleUpdate(id: string, payload: ProductInput) {
    const result = await updateProduct(id, payload)
    return result.data
  }

  async function handleDelete(product: Product) {
    const confirmed = window.confirm(`Delete “${product.name}”? This cannot be undone.`)
    if (!confirmed) return
    try {
      await deleteProduct(product.id)
      setProducts((prev) => prev.filter((item) => item.id !== product.id))
      setSelectedIds((prev) => {
        if (!prev.has(product.id)) return prev
        const next = new Set(prev)
        next.delete(product.id)
        return next
      })
      const tagList = await fetchProductTags()
      setTags(tagList.data.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  function toggleSelect(productId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      return next
    })
  }

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      if (products.length && prev.size === products.length) return new Set()
      return new Set(products.map((item) => item.id))
    })
  }

  async function handleBatchDelete() {
    const ids = [...selectedIds]
    if (!ids.length) return
    const confirmed = window.confirm(
      `Delete ${ids.length} selected product${ids.length === 1 ? '' : 's'}? This cannot be undone.`,
    )
    if (!confirmed) return

    setBatchDeleting(true)
    setError('')
    try {
      await deleteProducts(ids)
      const idSet = new Set(ids)
      setProducts((prev) => prev.filter((item) => !idSet.has(item.id)))
      setSelectedIds(new Set())
      const tagList = await fetchProductTags()
      setTags(tagList.data.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch delete failed')
    } finally {
      setBatchDeleting(false)
    }
  }

  const allSelected = products.length > 0 && selectedIds.size === products.length

  return (
    <>
      <ProductsToolbar
        query={query}
        onQueryChange={setQuery}
        filters={filters}
        onOpenFilters={() => setFilterSheetOpen(true)}
        onAddProduct={() => {
          setEditing(null)
          setModalOpen(true)
        }}
        selectedCount={selectedIds.size}
        allSelected={allSelected}
        hasProducts={!loading && products.length > 0}
        onToggleSelectAll={toggleSelectAll}
        onBatchDelete={handleBatchDelete}
        batchDeleting={batchDeleting}
      />

      {error ? <p className="form-error page-error">{error}</p> : null}

      {loading ? (
        <div className="empty-state panel">
          <p>Loading products…</p>
        </div>
      ) : (
        <ProductCardGrid
          products={products}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onSelect={(product) => {
            setEditing(product)
            setModalOpen(true)
          }}
          onDelete={handleDelete}
        />
      )}

      <FilterBottomSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        filters={filters}
        onApply={setFilters}
        categories={categories}
        brands={brands}
      />

      {can('products.edit') && modalOpen ? (
        <ProductFormModal
          product={editing}
          categories={categories}
          brands={brands}
          tagSuggestions={tags}
          onClose={closeModal}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
          onCategoriesChange={setCategories}
          onBrandsChange={setBrands}
          onSaved={async (saved) => {
            setProducts((prev) => {
              const exists = prev.some((item) => item.id === saved.id)
              if (exists) return prev.map((item) => (item.id === saved.id ? saved : item))
              return [saved, ...prev]
            })
            const tagList = await fetchProductTags()
            setTags(tagList.data.items)
          }}
        />
      ) : null}

      {can('products.categories') && categoriesModalOpen ? (
        <CategoriesManageModal
          onClose={() => setCategoriesModalOpen(false)}
          onChanged={(items) => setCategories(items)}
        />
      ) : null}

      {can('products.brands') && brandsModalOpen ? (
        <BrandsManageModal
          onClose={() => setBrandsModalOpen(false)}
          onChanged={(items) => setBrands(items)}
        />
      ) : null}

      {can('products.coupons') && couponListOpen ? (
        <GlobalCouponListModal
          onClose={() => setCouponListOpen(false)}
          onEdit={(coupon) => {
            setCouponListOpen(false)
            setEditingCoupon(coupon)
            setCouponModalOpen(true)
          }}
        />
      ) : null}

      {can('products.coupons') && couponModalOpen ? (
        <GlobalCouponFormModal
          coupon={editingCoupon}
          onClose={() => {
            setCouponModalOpen(false)
            setEditingCoupon(null)
          }}
          onSave={async (payload: GlobalCouponInput) => {
            if (editingCoupon?.id) {
              await updateGlobalCoupon(editingCoupon.id, payload)
            } else {
              await createGlobalCoupon(payload)
            }
          }}
        />
      ) : null}
    </>
  )
}
