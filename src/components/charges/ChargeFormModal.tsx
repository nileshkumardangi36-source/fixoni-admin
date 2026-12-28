import { useAdmin } from '../../adminContext'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { AdditionalCharge, AdditionalChargeInput, ServiceCategory } from '../../types'
import { AdminMultiSelect } from '../ui/AdminMultiSelect'

type Props = {
  scope: 'product' | 'service'
  charge?: AdditionalCharge | null
  categories: ServiceCategory[]
  onClose: () => void
  onSave: (payload: AdditionalChargeInput) => Promise<void>
}

export function ChargeFormModal({ scope, charge, categories, onClose, onSave }: Props) {
  const isService = scope === 'service'
  const [name, setName] = useState(charge?.name || '')
  const [amount, setAmount] = useState(charge?.amount != null ? String(charge.amount) : '')
  const [minCartValue, setMinCartValue] = useState(
    charge?.minCartValue != null ? String(charge.minCartValue) : '',
  )
  const [maxCartValue, setMaxCartValue] = useState(
    charge?.maxCartValue != null ? String(charge.maxCartValue) : '',
  )
  const [isActive, setIsActive] = useState(charge?.isActive !== false)
  const [allCategories, setAllCategories] = useState(
    charge ? charge.appliesToAllCategories !== false && charge.categoryIds.length === 0 : true,
  )
  const [categoryIds, setCategoryIds] = useState<string[]>(charge?.categoryIds || [])
  const [shareWithProvider, setShareWithProvider] = useState(Boolean(charge?.shareWithProvider))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const parsedAmount = Number(amount)
    if (!name.trim()) {
      setError('Fee name is required')
      return
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError('Enter a valid amount')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave({
        scope,
        name: name.trim(),
        amount: parsedAmount,
        minCartValue: minCartValue === '' ? null : Number(minCartValue),
        maxCartValue: maxCartValue === '' ? null : Number(maxCartValue),
        isActive,
        appliesToAllCategories: isService ? allCategories : true,
        categoryIds: isService && !allCategories ? categoryIds : [],
        shareWithProvider: isService ? shareWithProvider : false,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save charge')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-card-sm charge-form-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{charge ? 'Edit additional fee' : 'Add new additional fee'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error ? <p className="form-error">{error}</p> : null}
            <label className="field">
              <span>Fee Name</span>
              <small className="field-hint">This will be displayed to the customer and invoices.</small>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Flood Relief" />
            </label>
            <label className="field">
              <span>Amount</span>
              <small className="field-hint">Enter the amount of the fee.</small>
              <div className="rupee-input">
                <span>₹</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="1.00"
                />
              </div>
            </label>
            <div className="form-grid-2">
              <label className="field">
                <span>Min Cart Value</span>
                <div className="rupee-input">
                  <span>₹</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={minCartValue}
                    onChange={(e) => setMinCartValue(e.target.value)}
                    placeholder="Minimum cart value (optional)"
                  />
                </div>
              </label>
              <label className="field">
                <span>Max Cart Value</span>
                <div className="rupee-input">
                  <span>₹</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={maxCartValue}
                    onChange={(e) => setMaxCartValue(e.target.value)}
                    placeholder="Maximum cart value (optional)"
                  />
                </div>
              </label>
            </div>
            {isService ? (
              <label className="field">
                <span>Category</span>
                <small className="field-hint">Default is All service categories.</small>
                <AdminMultiSelect
                  aria-label="Service categories"
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  values={categoryIds}
                  allSelected={allCategories}
                  onChange={({ values, allSelected }) => {
                    setCategoryIds(values)
                    setAllCategories(allSelected)
                  }}
                />
              </label>
            ) : null}
            {isService ? (
              <div className="toggle-row">
                <div>
                  <strong>Show in partner earnings</strong>
                  <p>If on, this fee appears in the service partner earnings popup after the job is complete.</p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={shareWithProvider}
                    onChange={(e) => setShareWithProvider(e.target.checked)}
                  />
                  <span />
                </label>
              </div>
            ) : null}
            <div className="toggle-row">
              <div>
                <strong>Active</strong>
                <p>Enable or disable this fee.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                <span />
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : charge ? 'Save fee' : 'Add Fee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

type TableProps = {
  title: string
  hint: string
  items: AdditionalCharge[]
  loading: boolean
  filterSlot?: ReactNode
  onAdd: () => void
  onEdit: (item: AdditionalCharge) => void
  onDelete: (item: AdditionalCharge) => void
  showCategory?: boolean
  showPartner?: boolean
}

export function ChargeTable({
  title,
  hint,
  items,
  loading,
  filterSlot,
  onAdd,
  onEdit,
  onDelete,
  showCategory,
  showPartner,
}: TableProps) {
  const { can } = useAdmin()
  const editable = can('additional-charges.edit')
  const columns = 5 + Number(!!showCategory) + Number(!!showPartner) + Number(editable)

  function money(value: number | null) {
    if (value == null) return '—'
    return `₹${value.toLocaleString('en-IN')}`
  }

  return (
    <section className="panel charge-panel">
      <div className="panel-header charge-panel-header">
        <div>
          <h2>
            {title}
          </h2>
          <p>{hint}</p>
        </div>
        <button type="button" className="btn btn-primary" hidden={!can('additional-charges.edit')} onClick={onAdd}>
          <Plus size={16} /> Add charge
        </button>
      </div>
      {filterSlot ? <div className="charge-filter">{filterSlot}</div> : null}
      <div className="records-wrap">
        <table className="record-table charge-list">
          <thead>
            <tr>
              <th>Name</th>
              <th>Amount</th>
              <th>Min cart</th>
              <th>Max cart</th>
              {showCategory ? <th>Category</th> : null}
              {showPartner ? <th>Partner earnings</th> : null}
              <th>Status</th>
              {editable && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="charge-empty" colSpan={columns}>Loading…</td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td className="charge-empty" colSpan={columns}>No additional charges yet.</td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id}>
                  <td data-label="Name">{item.name}</td>
                  <td data-label="Amount">{money(item.amount)}</td>
                  <td data-label="Min cart">{money(item.minCartValue)}</td>
                  <td data-label="Max cart">{money(item.maxCartValue)}</td>
                  {showCategory ? (
                    <td data-label="Category">{item.appliesToAllCategories ? 'All' : item.categoryNames.join(', ') || '—'}</td>
                  ) : null}
                  {showPartner ? <td data-label="Partner earnings">{item.shareWithProvider ? 'Shown' : 'Hidden'}</td> : null}
                  <td data-label="Status">
                    <span className={`badge ${item.isActive ? 'success' : ''}`}>
                      {item.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {editable && <td className="charge-actions">
                    <ChargeActions item={item} onEdit={onEdit} onDelete={onDelete}/>
                  </td>}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function ChargeActions({ item, onEdit, onDelete }: Pick<TableProps, 'onEdit' | 'onDelete'> & { item: AdditionalCharge }) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const popup = menu.current!
    function place() {
      if (!popup.matches(':popover-open') || !trigger.current) return
      const anchor = trigger.current.getBoundingClientRect()
      const above = anchor.bottom + popup.offsetHeight + 12 > window.innerHeight
      popup.style.top = Math.max(8, above ? anchor.top - popup.offsetHeight - 6 : anchor.bottom + 6) + 'px'
      popup.style.left = Math.max(8, anchor.right - popup.offsetWidth) + 'px'
    }
    popup.addEventListener('toggle', place)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      popup.removeEventListener('toggle', place)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [])

  function choose(action: (item: AdditionalCharge) => void) {
    menu.current?.hidePopover()
    action(item)
  }

  return <>
    <button type="button" ref={trigger} popoverTarget={id} className="icon-btn" aria-label={'Actions for ' + item.name}>
      <MoreHorizontal size={18} />
    </button>
    <div popover="auto" id={id} ref={menu} className="charge-menu">
      <button type="button" onClick={() => choose(onEdit)}><Pencil size={15} /> Edit</button>
      <button type="button" onClick={() => choose(onDelete)}><Trash2 size={15} /> Delete</button>
    </div>
  </>
}
