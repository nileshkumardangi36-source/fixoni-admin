import { useEffect, useRef, useState } from 'react'
import { GripVertical, Pencil, Plus, Sparkles, X } from 'lucide-react'
import {
  createServiceCategory,
  fetchServiceCategories,
  reorderServiceCategories,
  updateServiceCategory,
} from '../../api/serviceCategories'
import { apiRequest } from '../../api/client'
import { setAdminUploadMetadata } from '../../utils/adminMediaUploadSession'
import { uploadImage } from '../../api/uploads'
import type { ServiceCategory } from '../../types'
import { showToast } from '../Toast'
import { ImageThumb } from '../products/ImageThumb'
import { ImageUploadZone } from '../products/ImageUploadZone'

type Props = {
  onClose: () => void
  onChanged: (items: ServiceCategory[]) => void
}

type EditorState = {
  id: string | null
  name: string
  image: string
  color: string
}

const COLOR_PRESETS = [
  '#E11D48',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
  '#EA580C',
  '#4F46E5',
  '#0D9488',
]

function randomColor() {
  return COLOR_PRESETS[Math.floor(Math.random() * COLOR_PRESETS.length)]
}

const emptyEditor = (): EditorState => ({
  id: null,
  name: '',
  image: '',
  color: randomColor(),
})

export function ServiceCategoriesManageModal({ onClose, onChanged }: Props) {
  const [items, setItems] = useState<ServiceCategory[]>([])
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
      const result = await fetchServiceCategories()
      const sorted = [...result.data.items].sort(
        (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name),
      )
      setItems(sorted)
      onChanged(sorted)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load service categories')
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

  function openEdit(category: ServiceCategory) {
    setEditor({
      id: category.id,
      name: category.name,
      image: category.image || '',
      color: category.color || randomColor(),
    })
    setError('')
  }

  function handleEditorSaved(saved: ServiceCategory) {
    const next = editor?.id
      ? items.map((item) => (item.id === saved.id ? saved : item))
      : [...items, saved]
    const sorted = [...next].sort(
      (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name),
    )
    setItems(sorted)
    onChanged(sorted)
    setEditor(null)
  }

  async function commitOrder(next: ServiceCategory[]) {
    setItems(next)
    onChanged(next)
    setReordering(true)
    setError('')
    try {
      const result = await reorderServiceCategories(next.map((item) => item.id))
      const sorted = [...result.data.items].sort(
        (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name),
      )
      setItems(sorted)
      onChanged(sorted)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reorder categories')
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
              <h3>Service categories</h3>
              <p className="muted-note">
                Add, edit, reorder, and set badge colors. Order matches the app category sidebar.
                Services keep their category link when you rename.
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
                    : `${items.length} categor${items.length === 1 ? 'y' : 'ies'}`}
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openCreate}
                  disabled={!!editor}
                >
                  <Plus size={14} /> Add category
                </button>
              </div>

              {error ? <div className="form-error">{error}</div> : null}

              {loading ? (
                <p className="muted-note">Loading categories…</p>
              ) : items.length === 0 ? (
                <p className="muted-note">No categories yet. Add one to organize services.</p>
              ) : (
                <ul className="category-manage-list" aria-label="Service categories">
                  {items.map((category, index) => (
                    <li
                      key={category.id}
                      className={[
                        'category-manage-row',
                        draggingId === category.id ? 'is-dragging' : '',
                        dropTargetId === category.id && draggingId !== category.id
                          ? 'is-drop-target'
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      draggable={!editor && !reordering}
                      onDragStart={(e) => {
                        if (editor) return
                        dragIdRef.current = category.id
                        setDraggingId(category.id)
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', category.id)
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
                        if (dropTargetId !== category.id) setDropTargetId(category.id)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        const fromId = dragIdRef.current
                        dragIdRef.current = null
                        setDraggingId(null)
                        setDropTargetId(null)
                        if (!fromId) return
                        moveItem(fromId, category.id)
                      }}
                    >
                      <span className="category-manage-handle" title="Drag to reorder" aria-hidden>
                        <GripVertical size={16} />
                      </span>
                      <span className="category-manage-order">{index + 1}</span>
                      <div className="category-manage-thumb">
                        {category.image ? (
                          <img src={category.image} alt="" />
                        ) : (
                          <span className="category-manage-thumb-fallback">
                            {category.name.slice(0, 1)}
                          </span>
                        )}
                      </div>
                      <div className="category-manage-meta">
                        <strong>{category.name}</strong>
                        <span className="muted-note">{category.slug}</span>
                      </div>
                      <span
                        className="service-category-color-swatch"
                        style={{ background: category.color || '#2563EB' }}
                        title={category.color}
                        aria-hidden
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEdit(category)}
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
        <ServiceCategoryEditorPopup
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
  onSaved: (category: ServiceCategory) => void
}

function ServiceCategoryEditorPopup({ editor, onChange, onClose, onSaved }: EditorPopupProps) {
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isEdit = Boolean(editor.id)
  const [generating, setGenerating] = useState(false)

  async function generateImage() {
    const name = editor.name.trim()
    if (!name || uploading || saving) return
    setError('')
    setUploading(true)
    setGenerating(true)
    try {
      const { data } = await apiRequest<{ data: { mime: string; base64: string } }>('/service-categories/generate-image', {
        method: 'POST', body: { name },
      })
      const bytes = Uint8Array.from(atob(data.base64), c => c.charCodeAt(0))
      const file = new File([bytes], 'category.' + data.mime.split('/')[1], { type: data.mime })
      setAdminUploadMetadata(file, { name: name.slice(0, 100) + ' category', tags: ['service-category', 'gemini'] })
      const result = await uploadImage(file, 'service-categories')
      onChange({ ...editor, image: result.data.url })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image generation failed')
    } finally {
      setGenerating(false)
      setUploading(false)
    }
  }

  async function handleFile(file?: File | null) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const result = await uploadImage(file, 'service-categories')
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
      setError('Category name is required')
      return
    }
    const color = editor.color.trim()
    if (!/^#[0-9A-Fa-f]{6}$/.test(color)) {
      setError('Pick a valid badge color')
      return
    }

    setSaving(true)
    setError('')
    try {
      if (editor.id) {
        const result = await updateServiceCategory(editor.id, {
          name,
          image: editor.image,
          color,
        })
        showToast('Service category updated')
        onSaved(result.data)
      } else {
        const result = await createServiceCategory({
          name,
          image: editor.image,
          color,
        })
        showToast('Service category added')
        onSaved(result.data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save category')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-overlay modal-overlay-nested"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-category-editor-title"
    >
      <div className="modal-card modal-card-sm category-editor-popup" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 id="service-category-editor-title">{isEdit ? 'Edit category' : 'Add category'}</h3>
            <p className="muted-note">
              {isEdit
                ? 'Updates apply to every service linked to this category, including badge color.'
                : 'New categories appear in the app sidebar after save. Color is used for card badges.'}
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
          <fieldset disabled={uploading || saving} style={{ border: 0, margin: 0, padding: 0, minWidth: 0, display: 'grid', gap: 14 }}>
          <label className="field">
            <span>Name</span>
            <input
              value={editor.name}
              onChange={(e) => onChange({ ...editor, name: e.target.value })}
              placeholder="e.g. AC Repair"
              autoFocus
            />
          </label>

          <div className="field">
            <span>Badge color</span>
            <div className="service-category-color-row">
              <input
                type="color"
                value={/^#[0-9A-Fa-f]{6}$/.test(editor.color) ? editor.color : '#2563EB'}
                onChange={(e) => onChange({ ...editor, color: e.target.value.toUpperCase() })}
                aria-label="Pick badge color"
              />
              <input
                value={editor.color}
                onChange={(e) => onChange({ ...editor, color: e.target.value.toUpperCase() })}
                placeholder="#2563EB"
                maxLength={7}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onChange({ ...editor, color: randomColor() })}
              >
                Random
              </button>
            </div>
            <div className="service-category-color-presets" role="list">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={[
                    'service-category-color-preset',
                    editor.color.toUpperCase() === preset ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ background: preset }}
                  aria-label={`Use ${preset}`}
                  onClick={() => onChange({ ...editor, color: preset })}
                />
              ))}
            </div>
            <p className="muted-note service-field-hint">
              This color appears as the category badge on service cards in admin and the app.
            </p>
          </div>

          <div className="field">
            <span>Category image · 1:1 square</span>
            <button type="button" className="btn btn-ghost" disabled={!editor.name.trim() || uploading || saving} onClick={generateImage}>
              <Sparkles size={16} /> {generating ? 'Generating artwork…' : 'Generate with Gemini'}
            </button>
            <div className="image-upload-row">
              {editor.image ? (
                <ImageThumb
                  url={editor.image}
                  alt={editor.name || 'Category'}
                  deleteRemote={false}
                  onDeleted={() => onChange({ ...editor, image: '' })}
                />
              ) : null}
              <ImageUploadZone
                squareSize={600}
                uploading={uploading}
                label={editor.image ? 'Replace' : 'Upload'}
                onFiles={(files) => handleFile(Array.from(files)[0])}
                onExisting={(assets) => onChange({ ...editor, image: assets[0]?.url || editor.image })}
              />
            </div>
            <p className="muted-note">Recommended aspect ratio 1:1 · 600 × 600 px. Keep the subject centered.</p>
          </div>

          </fieldset>
          {error ? <p className="form-error">{error}</p> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving || uploading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
