import { useState } from 'react'
import { X } from 'lucide-react'
import { createBrand } from '../../api/brands'
import { createCategory } from '../../api/categories'
import { uploadImage } from '../../api/uploads'
import type { Brand, Category } from '../../types'
import { ImageThumb } from './ImageThumb'
import { ImageUploadZone } from './ImageUploadZone'

type EntityKind = 'category' | 'brand'

type Props = {
  kind: EntityKind
  onClose: () => void
  onCreated: (entity: Category | Brand) => void
}

export function EntityMiniModal({ kind, onClose, onCreated }: Props) {
  const [name, setName] = useState('')
  const [image, setImage] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const title = kind === 'category' ? 'Add Category' : 'Add Brand'

  async function handleFile(file?: File | null) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const result = await uploadImage(file, kind === 'category' ? 'categories' : 'brands')
      setImage(result.data.url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Name is required')
      return
    }
    setSaving(true)
    setError('')
    try {
      const payload = { name: name.trim(), image }
      const result =
        kind === 'category' ? await createCategory(payload) : await createBrand(payload)
      onCreated(result.data)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <form className="modal-body" onSubmit={handleSubmit}>
          <label className="field">
            <span>{kind === 'category' ? 'Category' : 'Brand'} name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter name" />
          </label>

          <div className="field">
            <span>Image</span>
            <div className="image-upload-row">
              {image ? (
                <ImageThumb url={image} onDeleted={() => setImage('')} />
              ) : null}
              <ImageUploadZone
                uploading={uploading}
                label={image ? 'Replace' : 'Upload'}
                onFiles={(files) => handleFile(Array.from(files)[0])}
                onExisting={(assets) => setImage(assets[0]?.url || image)}
              />
            </div>
          </div>

          {error ? <p className="form-error">{error}</p> : null}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
              {saving ? 'Saving…' : title}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
