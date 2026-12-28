import { useEffect, useRef, useState } from 'react'
import { GripVertical, Pencil, Plus, X } from 'lucide-react'
import { createBrand, fetchBrands, reorderBrands, updateBrand } from '../../api/brands'
import { uploadImage } from '../../api/uploads'
import type { Brand } from '../../types'
import { showToast } from '../Toast'
import { ImageThumb } from './ImageThumb'
import { ImageUploadZone } from './ImageUploadZone'

type Props = {
  onClose: () => void
  onChanged: (items: Brand[]) => void
}

type EditorState = {
  id: string | null
  name: string
  image: string
}

const emptyEditor = (): EditorState => ({
  id: null,
  name: '',
  image: '',
})

function sortBrands(items: Brand[]) {
  return [...items].sort(
    (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name),
  )
}

export function BrandsManageModal({ onClose, onChanged }: Props) {
  const [items, setItems] = useState<Brand[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reordering, setReordering] = useState(false)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetId, setDropTargetId] = useState<string | null>(null)
  const dragIdRef = useRef<string | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await fetchBrands()
      const sorted = sortBrands(result.data.items)
      setItems(sorted)
      onChanged(sorted)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load brands')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function openCreate() {
    setEditor(emptyEditor())
    setError('')
  }

  function openEdit(brand: Brand) {
    setEditor({
      id: brand.id,
      name: brand.name,
      image: brand.image || '',
    })
    setError('')
  }

  function handleEditorSaved(saved: Brand) {
    const next = editor?.id
      ? items.map((item) => (item.id === saved.id ? saved : item))
      : [...items, saved]
    const sorted = sortBrands(next)
    setItems(sorted)
    onChanged(sorted)
    setEditor(null)
  }

  async function commitOrder(next: Brand[]) {
    setItems(next)
    onChanged(next)
    setReordering(true)
    setError('')
    try {
      const result = await reorderBrands(next.map((item) => item.id))
      const sorted = sortBrands(result.data.items)
      setItems(sorted)
      onChanged(sorted)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reorder brands')
      await load()
    } finally {
      setReordering(false)
    }
  }

  function moveItem(fromId: string, toId: string) {
    if (fromId === toId) return
    const from = items.findIndex((item) => item.id === fromId)
    const to = items.findIndex((item) => item.id === toId)
    if (from < 0 || to < 0) return
    const next = [...items]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    void commitOrder(next)
  }

  return (
    <>
      <div className="modal-overlay">
        <div
          className="modal-card modal-card-lg modal-card-fixed categories-manage-modal"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header">
            <div>
              <h3>Brands</h3>
              <p className="muted-note">
                Add, edit, and reorder brands. Products keep their brand link when you rename.
              </p>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>

          <div className="modal-scroll">
            <div className="modal-body categories-manage-body">
              <div className="field-row-between">
                <span className="muted-note" style={{ margin: 0 }}>
                  {reordering
                    ? 'Saving order…'
                    : `${items.length} brand${items.length === 1 ? '' : 's'}`}
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openCreate}
                  disabled={!!editor}
                >
                  <Plus size={14} /> Add brand
                </button>
              </div>

              {error ? <div className="form-error">{error}</div> : null}

              {loading ? (
                <p className="muted-note">Loading brands…</p>
              ) : items.length === 0 ? (
                <p className="muted-note">No brands yet. Add one to organize products by brand.</p>
              ) : (
                <ul className="category-manage-list" aria-label="Brands">
                  {items.map((brand, index) => (
                    <li
                      key={brand.id}
                      className={[
                        'category-manage-row',
                        draggingId === brand.id ? 'is-dragging' : '',
                        dropTargetId === brand.id && draggingId !== brand.id
                          ? 'is-drop-target'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      draggable={!editor && !reordering}
                      onDragStart={(e) => {
                        if (editor) return
                        dragIdRef.current = brand.id
                        setDraggingId(brand.id)
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', brand.id)
                      }}
                      onDragEnd={() => {
                        dragIdRef.current = null
                        setDraggingId(null)
                        setDropTargetId(null)
                      }}
                      onDragOver={(e) => {
                        if (!dragIdRef.current || editor) return
                        e.preventDefault()
                        e.dataTransfer.dropEffect = 'move'
                        if (dropTargetId !== brand.id) setDropTargetId(brand.id)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        const fromId = dragIdRef.current
                        dragIdRef.current = null
                        setDraggingId(null)
                        setDropTargetId(null)
                        if (!fromId) return
                        moveItem(fromId, brand.id)
                      }}
                    >
                      <span className="category-manage-handle" title="Drag to reorder" aria-hidden>
                        <GripVertical size={16} />
                      </span>
                      <span className="category-manage-order">{index + 1}</span>
                      <div className="category-manage-thumb">
                        {brand.image ? (
                          <img src={brand.image} alt="" />
                        ) : (
                          <span className="category-manage-thumb-fallback">
                            {brand.name.slice(0, 1)}
                          </span>
                        )}
                      </div>
                      <div className="category-manage-meta">
                        <strong>{brand.name}</strong>
                        <span className="muted-note">{brand.slug}</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEdit(brand)}
                        disabled={!!editor || reordering}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {editor ? (
        <BrandEditorPopup
          editor={editor}
          onChange={setEditor}
          onClose={() => setEditor(null)}
          onSaved={handleEditorSaved}
        />
      ) : null}
    </>
  )
}

type EditorPopupProps = {
  editor: EditorState
  onChange: (next: EditorState | null) => void
  onClose: () => void
  onSaved: (brand: Brand) => void
}

function BrandEditorPopup({ editor, onChange, onClose, onSaved }: EditorPopupProps) {
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isEdit = Boolean(editor.id)

  async function handleFile(file?: File | null) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const result = await uploadImage(file, 'brands')
      onChange({ ...editor, image: result.data.url })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const name = editor.name.trim()
    if (!name) {
      setError('Brand name is required')
      return
    }

    setSaving(true)
    setError('')
    try {
      if (editor.id) {
        const result = await updateBrand(editor.id, {
          name,
          image: editor.image,
        })
        showToast('Brand updated')
        onSaved(result.data)
      } else {
        const result = await createBrand({ name, image: editor.image })
        showToast('Brand added')
        onSaved(result.data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save brand')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-overlay modal-overlay-nested"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-editor-title"
    >
      <div className="modal-card modal-card-sm category-editor-popup" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 id="brand-editor-title">{isEdit ? 'Edit brand' : 'Add brand'}</h3>
            <p className="muted-note">
              {isEdit
                ? 'Updates apply to every product linked to this brand.'
                : 'New brands appear in product filters after save.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
            disabled={saving || uploading}
          >
            <X size={18} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <label className="field">
            <span>Name</span>
            <input
              value={editor.name}
              onChange={(e) => onChange({ ...editor, name: e.target.value })}
              placeholder="e.g. Anchor"
              autoFocus
            />
          </label>

          <div className="field">
            <span>Image</span>
            <div className="image-upload-row">
              {editor.image ? (
                <ImageThumb
                  url={editor.image}
                  alt={editor.name || 'Brand'}
                  deleteRemote={false}
                  onDeleted={() => onChange({ ...editor, image: '' })}
                />
              ) : null}
              <ImageUploadZone
                uploading={uploading}
                label={editor.image ? 'Replace' : 'Upload'}
                onFiles={(files) => handleFile(Array.from(files)[0])}
                onExisting={(assets) => onChange({ ...editor, image: assets[0]?.url || editor.image })}
              />
            </div>
            <p className="muted-note service-field-hint">
              Replacing the image uploads a new file to Cloudinary and removes the old one on save.
            </p>
          </div>

          {error ? <p className="form-error">{error}</p> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving || uploading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add brand'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
