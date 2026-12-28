import { useEffect, useState, type FormEvent } from 'react'
import { GripVertical, Plus, Trash2, X } from 'lucide-react'
import { AdminSelect } from '../ui/AdminSelect'
import type { ServiceDetailsField } from '../../types'

const FIELD_TYPE_OPTIONS: Array<{
  value: ServiceDetailsField['fieldType']
  label: string
  hint: string
}> = [
  { value: 'text', label: 'Text field', hint: 'Label + placeholder' },
  { value: 'image', label: 'Image input', hint: 'Label heading' },
  { value: 'video', label: 'Video input', hint: 'Label + optional description' },
  { value: 'colour', label: 'Colour picker', hint: 'Label + optional description' },
]

type Props = {
  initialFields?: ServiceDetailsField[]
  onSave: (fields: ServiceDetailsField[]) => void
  onCancel: () => void
}

function newField(fieldType: ServiceDetailsField['fieldType'] = 'text'): ServiceDetailsField {
  const stamp = Date.now().toString(36)
  return {
    id: `field_${stamp}_${fieldType}`,
    fieldType,
    label: '',
    placeholder: '',
    description: '',
    required: true,
  }
}

export function ServiceDetailsSchemaModal({ initialFields = [], onSave, onCancel }: Props) {
  const [fields, setFields] = useState<ServiceDetailsField[]>(
    initialFields.length ? initialFields.map((f) => ({ ...f })) : [newField()],
  )
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  function updateField(index: number, patch: Partial<ServiceDetailsField>) {
    setFields((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  function removeField(index: number) {
    setFields((prev) => {
      if (prev.length <= 1) return [newField()]
      return prev.filter((_, i) => i !== index)
    })
  }

  function moveField(index: number, dir: -1 | 1) {
    setFields((prev) => {
      const next = [...prev]
      const j = index + dir
      if (j < 0 || j >= next.length) return prev
      ;[next[index], next[j]] = [next[j], next[index]]
      return next
    })
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const cleaned = fields
      .map((f, i) => ({
        ...f,
        id: (f.id || `field_${i + 1}`).trim(),
        label: f.label.trim(),
        placeholder: (f.placeholder || '').trim(),
        description: (f.description || '').trim(),
      }))
      .filter((f) => f.label)

    if (!cleaned.length) {
      setError('Add at least one field with a label, or cancel to leave Service type 2')
      return
    }
    for (const f of cleaned) {
      if (!f.label) {
        setError('Every field needs a label')
        return
      }
    }
    onSave(cleaned)
  }

  return (
    <div className="modal-overlay modal-overlay-nested" role="presentation">
      <div
        className="modal-card modal-card-lg modal-card-fixed"
        role="dialog"
        aria-modal="true"
        aria-labelledby="service-schema-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="service-schema-title">Service Details fields (Type 2)</h2>
            <p className="muted-note">
              These fields appear on the customer app after Address Details. Closing without saving
              reverts Service type 2.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form className="modal-form-layout" onSubmit={handleSubmit}>
          <div className="modal-scroll">
            <div className="modal-body service-schema-body">
            {error ? <p className="form-error">{error}</p> : null}

            <div className="service-schema-list">
              {fields.map((field, index) => (
                <div key={field.id || `row-${index}`} className="service-schema-card">
                  <div className="service-schema-card-toolbar">
                    <span className="service-schema-card-index">
                      <GripVertical size={14} /> Field {index + 1}
                    </span>
                    <div className="service-schema-card-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => moveField(index, -1)}
                        disabled={index === 0}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => moveField(index, 1)}
                        disabled={index === fields.length - 1}
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => removeField(index)}
                        aria-label="Remove field"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <label className="field">
                    <span>Field type</span>
                    <AdminSelect
                      aria-label="Field type"
                      value={field.fieldType}
                      onChange={(next) =>
                        updateField(index, {
                          fieldType: next as ServiceDetailsField['fieldType'],
                        })
                      }
                      options={FIELD_TYPE_OPTIONS.map((opt) => ({
                        value: opt.value,
                        label: `${opt.label} — ${opt.hint}`,
                      }))}
                    />
                  </label>

                  <label className="field">
                    <span>Label *</span>
                    <input
                      value={field.label}
                      onChange={(e) => updateField(index, { label: e.target.value })}
                      placeholder="Shown to the customer"
                      required
                    />
                  </label>

                  {field.fieldType === 'text' || field.fieldType === 'textarea' ? (
                    <label className="field">
                      <span>Placeholder</span>
                      <input
                        value={field.placeholder || ''}
                        onChange={(e) => updateField(index, { placeholder: e.target.value })}
                        placeholder="Optional hint inside the input"
                      />
                    </label>
                  ) : null}

                  {field.fieldType === 'video' || field.fieldType === 'colour' ? (
                    <label className="field">
                      <span>Description (optional)</span>
                      <input
                        value={field.description || ''}
                        onChange={(e) => updateField(index, { description: e.target.value })}
                        placeholder="Short helper text under the field"
                      />
                    </label>
                  ) : null}

                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={field.required !== false}
                      onChange={(e) => updateField(index, { required: e.target.checked })}
                    />
                    <span>Required</span>
                  </label>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setFields((prev) => [...prev, newField()])}
            >
              <Plus size={14} /> Add field
            </button>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onCancel}>
              Cancel (revert type 2)
            </button>
            <button type="submit" className="btn btn-primary">
              Save fields
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export const TYPE3_FIXED_FIELDS_NOTE = [
  'Defective product name (text)',
  'Describe issue (textarea)',
  'Defective product image',
  'Defective product video (optional)',
] as const
