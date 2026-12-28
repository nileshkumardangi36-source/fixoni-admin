import { useCallback, useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { checkTechnicianIdAvailable, createAdminTechnician } from '../../api/technicians'
import { fetchServiceCategories } from '../../api/serviceCategories'
import { uploadImage } from '../../api/uploads'
import { showToast } from '../Toast'
import { ImageThumb } from '../products/ImageThumb'
import { ImageUploadZone } from '../products/ImageUploadZone'
import type {
  ServiceCategory,
  TechnicianEducationLevel,
  TechnicianPartner,
  TechnicianPartnerInput,
} from '../../types'

type Props = {
  onClose: () => void
  onCreated: (tech: TechnicianPartner) => void
}

type Draft = {
  profileImageUrl: string
  name: string
  phone: string
  email: string
  age: string
  addressLine1: string
  addressLine2: string
  state: string
  district: string
  city: string
  pincode: string
  landmark: string
  lat: string
  lng: string
  aadharFrontUrl: string
  aadharBackUrl: string
  panUrl: string
  educationLevel: TechnicianEducationLevel | ''
  otherQualification: string
  technicianId: string
  password: string
  confirmPassword: string
  serviceCategoryIds: string[]
  acceptanceWindowStart: string
  acceptanceWindowEnd: string
  accountNumber: string
  ifsc: string
  upiId: string
}

const STEPS = [
  'Profile',
  'Location',
  'Documents',
  'Education',
  'Credentials',
  'Categories',
  'Availability',
  'Bank',
] as const

const emptyDraft = (): Draft => ({
  profileImageUrl: '',
  name: '',
  phone: '',
  email: '',
  age: '',
  addressLine1: '',
  addressLine2: '',
  state: '',
  district: '',
  city: '',
  pincode: '',
  landmark: '',
  lat: '',
  lng: '',
  aadharFrontUrl: '',
  aadharBackUrl: '',
  panUrl: '',
  educationLevel: '',
  otherQualification: '',
  technicianId: '',
  password: '',
  confirmPassword: '',
  serviceCategoryIds: [],
  acceptanceWindowStart: '09:00',
  acceptanceWindowEnd: '18:00',
  accountNumber: '',
  ifsc: '',
  upiId: '',
})

/**
 * Admin "Add service partner" wizard.
 * Creates via POST /admin/technicians with default status `pending`
 * (same as app apply). Approve separately from the detail modal.
 */
export function AddTechnicianWizardModal({ onClose, onCreated }: Props) {
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [categoriesError, setCategoriesError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [idLabel, setIdLabel] = useState('')
  const [idAvailable, setIdAvailable] = useState<boolean | null>(null)
  const [idChecking, setIdChecking] = useState(false)

  useEffect(() => {
    fetchServiceCategories()
      .then((res) => setCategories(res.data.items))
      .catch((err) =>
        setCategoriesError(err instanceof Error ? err.message : 'Failed to load categories'),
      )
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploading) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, saving, uploading])

  const patch = useCallback((partial: Partial<Draft>) => {
    setDraft((prev) => ({ ...prev, ...partial }))
    setError('')
  }, [])

  useEffect(() => {
    const id = draft.technicianId.trim().toLowerCase()
    if (!id || id.length < 3) {
      setIdAvailable(null)
      setIdLabel('')
      return
    }
    setIdChecking(true)
    const timer = window.setTimeout(() => {
      checkTechnicianIdAvailable(id)
        .then((res) => {
          setIdAvailable(res.data.available)
          setIdLabel(res.data.label || (res.data.available ? 'available' : 'not available'))
        })
        .catch(() => {
          setIdAvailable(null)
          setIdLabel('')
        })
        .finally(() => setIdChecking(false))
    }, 400)
    return () => window.clearTimeout(timer)
  }, [draft.technicianId])

  async function uploadField(
    field: keyof Pick<
      Draft,
      'profileImageUrl' | 'aadharFrontUrl' | 'aadharBackUrl' | 'panUrl'
    >,
    files: FileList | File[],
  ) {
    const file = Array.from(files)[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const result = await uploadImage(file, 'technician-partner/admin')
      patch({ [field]: result.data.url })
      showToast('Image uploaded')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      setUploading(false)
    }
  }

  function validateStep(index: number): string | null {
    switch (index) {
      case 0:
        if (!draft.profileImageUrl) return 'Profile image is required'
        if (!draft.name.trim()) return 'Name is required'
        if (!draft.phone.trim()) return 'Phone is required'
        if (!draft.email.trim() || !draft.email.includes('@')) return 'Valid email is required'
        {
          const age = Number(draft.age)
          if (!Number.isFinite(age) || age < 18 || age > 100) return 'Age must be 18–100'
        }
        return null
      case 1:
        if (!draft.addressLine1.trim()) return 'Address line 1 is required'
        if (!draft.state.trim()) return 'State is required'
        if (!draft.district.trim()) return 'District is required'
        if (!draft.city.trim()) return 'City is required'
        if (!/^\d{6}$/.test(draft.pincode.trim())) return 'Pincode must be 6 digits'
        if (draft.lat.trim() || draft.lng.trim()) {
          if (!Number.isFinite(Number(draft.lat)) || !Number.isFinite(Number(draft.lng))) {
            return 'Enter valid latitude and longitude, or leave both blank'
          }
        }
        return null
      case 2:
        if (!draft.aadharFrontUrl) return 'Aadhar front is required'
        if (!draft.aadharBackUrl) return 'Aadhar back is required'
        if (!draft.panUrl) return 'PAN image is required'
        return null
      case 3:
        if (!draft.educationLevel) return 'Select education level'
        if (draft.educationLevel === 'other' && !draft.otherQualification.trim()) {
          return 'Enter other qualification'
        }
        return null
      case 4: {
        const id = draft.technicianId.trim().toLowerCase()
        if (!/^[a-z0-9._-]{3,32}$/i.test(id)) return 'Invalid service partner ID format'
        if (idAvailable !== true) return 'Service Partner ID must be available'
        if (draft.password.length < 6) return 'Password must be at least 6 characters'
        if (draft.password !== draft.confirmPassword) return 'Passwords do not match'
        return null
      }
      case 5:
        if (!draft.serviceCategoryIds.length) return 'Select at least one service category'
        return null
      case 6: {
        const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/
        if (!timeRe.test(draft.acceptanceWindowStart)) return 'Select a valid start time'
        if (!timeRe.test(draft.acceptanceWindowEnd)) return 'Select a valid end time'
        if (draft.acceptanceWindowStart === draft.acceptanceWindowEnd) {
          return 'End time must be different from start time'
        }
        return null
      }
      case 7:
        if (!draft.accountNumber.trim()) return 'Account number is required'
        if (!draft.ifsc.trim()) return 'IFSC is required'
        if (!draft.upiId.trim()) return 'UPI ID is required'
        return null
      default:
        return null
    }
  }

  const payload = useMemo((): TechnicianPartnerInput => {
    return {
      technicianId: draft.technicianId.trim().toLowerCase(),
      password: draft.password,
      profileImageUrl: draft.profileImageUrl,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim().toLowerCase(),
      age: Number(draft.age),
      addressLine1: draft.addressLine1.trim(),
      addressLine2: draft.addressLine2.trim(),
      state: draft.state.trim(),
      district: draft.district.trim(),
      city: draft.city.trim(),
      pincode: draft.pincode.trim(),
      landmark: draft.landmark.trim(),
      geo:
        draft.lat.trim() && draft.lng.trim()
          ? { lat: Number(draft.lat), lng: Number(draft.lng) }
          : null,
      aadharFrontUrl: draft.aadharFrontUrl,
      aadharBackUrl: draft.aadharBackUrl,
      panUrl: draft.panUrl,
      educationLevel: draft.educationLevel as TechnicianEducationLevel,
      otherQualification: draft.otherQualification.trim(),
      serviceCategoryIds: draft.serviceCategoryIds,
      acceptanceWindowStart: draft.acceptanceWindowStart,
      acceptanceWindowEnd: draft.acceptanceWindowEnd,
      accountNumber: draft.accountNumber.trim(),
      ifsc: draft.ifsc.trim().toUpperCase(),
      upiId: draft.upiId.trim(),
      // Default pending — admin can approve from detail modal.
      status: 'pending',
    }
  }, [draft])

  async function goNext() {
    const err = validateStep(step)
    if (err) {
      setError(err)
      return
    }
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1)
      setError('')
      return
    }

    setSaving(true)
    setError('')
    try {
      const result = await createAdminTechnician(payload)
      showToast('Service Partner application created (pending)')
      onCreated(result.data)
      onClose()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Create failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  function toggleCategory(id: string) {
    patch({
      serviceCategoryIds: draft.serviceCategoryIds.includes(id)
        ? draft.serviceCategoryIds.filter((x) => x !== id)
        : [...draft.serviceCategoryIds, id],
    })
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card modal-card-lg tech-wizard-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Add service partner</h3>
            <p className="muted-note">
              Step {step + 1} of {STEPS.length} · {STEPS[step]}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="tech-wizard-steps">
          {STEPS.map((label, i) => (
            <div
              key={label}
              className={`tech-wizard-step-pill ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}
            >
              {i + 1}. {label}
            </div>
          ))}
        </div>

        <div className="modal-scroll">
          <div className="modal-body form-stack">
            {error ? <div className="form-error">{error}</div> : null}

            {step === 0 ? (
              <>
                <div className="field">
                  <span>Profile image *</span>
                  {draft.profileImageUrl ? (
                    <ImageThumb
                      url={draft.profileImageUrl}
                      alt="Profile"
                      onDeleted={() => patch({ profileImageUrl: '' })}
                    />
                  ) : (
                    <ImageUploadZone
                      uploading={uploading}
                      label="Upload profile photo"
                      allowExisting={false}
                      onFiles={(files) => uploadField('profileImageUrl', files)}
                    />
                  )}
                </div>
                <label className="field">
                  <span>Name *</span>
                  <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
                </label>
                <label className="field">
                  <span>Phone *</span>
                  <input value={draft.phone} onChange={(e) => patch({ phone: e.target.value })} />
                </label>
                <label className="field">
                  <span>Email *</span>
                  <input
                    type="email"
                    value={draft.email}
                    onChange={(e) => patch({ email: e.target.value })}
                  />
                </label>
                <p className="muted-note">Admin-created accounts are marked email-verified by the server.</p>
                <label className="field">
                  <span>Age *</span>
                  <input value={draft.age} onChange={(e) => patch({ age: e.target.value })} />
                </label>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <label className="field">
                  <span>Address line 1 *</span>
                  <input value={draft.addressLine1} onChange={(e) => patch({ addressLine1: e.target.value })} />
                </label>
                <label className="field">
                  <span>Address line 2</span>
                  <input value={draft.addressLine2} onChange={(e) => patch({ addressLine2: e.target.value })} />
                </label>
                <div className="tech-wizard-two-col">
                  <label className="field">
                    <span>State *</span>
                    <input value={draft.state} onChange={(e) => patch({ state: e.target.value })} />
                  </label>
                  <label className="field">
                    <span>District *</span>
                    <input value={draft.district} onChange={(e) => patch({ district: e.target.value })} />
                  </label>
                </div>
                <div className="tech-wizard-two-col">
                  <label className="field">
                    <span>City *</span>
                    <input value={draft.city} onChange={(e) => patch({ city: e.target.value })} />
                  </label>
                  <label className="field">
                    <span>Pincode *</span>
                    <input
                      value={draft.pincode}
                      maxLength={6}
                      onChange={(e) => patch({ pincode: e.target.value })}
                    />
                  </label>
                </div>
                <label className="field">
                  <span>Landmark</span>
                  <input value={draft.landmark} onChange={(e) => patch({ landmark: e.target.value })} />
                </label>
                <div className="tech-wizard-two-col">
                  <label className="field">
                    <span>Latitude (optional)</span>
                    <input value={draft.lat} onChange={(e) => patch({ lat: e.target.value })} placeholder="22.7196" />
                  </label>
                  <label className="field">
                    <span>Longitude (optional)</span>
                    <input value={draft.lng} onChange={(e) => patch({ lng: e.target.value })} placeholder="75.8577" />
                  </label>
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <div className="service-image-row">
                {(
                  [
                    ['aadharFrontUrl', 'Aadhar front *'],
                    ['aadharBackUrl', 'Aadhar back *'],
                    ['panUrl', 'PAN *'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="field">
                    <span>{label}</span>
                    {draft[field] ? (
                      <ImageThumb
                        url={draft[field]}
                        alt={label}
                        onDeleted={() => patch({ [field]: '' })}
                      />
                    ) : (
                      <ImageUploadZone
                        uploading={uploading}
                        label="Upload"
                        allowExisting={false}
                        onFiles={(files) => uploadField(field, files)}
                      />
                    )}
                  </div>
                ))}
              </div>
            ) : null}

            {step === 3 ? (
              <>
                <p>
                  <strong>Q. How much have you studied?</strong>
                </p>
                {(
                  [
                    ['graduation', 'Graduation'],
                    ['inter', 'Inter (12th)'],
                    ['matric', 'Matric (10th)'],
                    ['other', 'Other qualifications'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="checkbox-row tech-choice-row">
                    <input
                      type="radio"
                      name="education"
                      checked={draft.educationLevel === value}
                      onChange={() => patch({ educationLevel: value })}
                    />
                    <span>{label}</span>
                  </label>
                ))}
                {draft.educationLevel === 'other' ? (
                  <label className="field">
                    <span>Other qualification *</span>
                    <input
                      value={draft.otherQualification}
                      onChange={(e) => patch({ otherQualification: e.target.value })}
                    />
                  </label>
                ) : null}
              </>
            ) : null}

            {step === 4 ? (
              <>
                <label className="field">
                  <span>Service Partner ID *</span>
                  <input
                    value={draft.technicianId}
                    onChange={(e) => patch({ technicianId: e.target.value.toLowerCase() })}
                    autoCapitalize="off"
                  />
                  {idChecking ? <span className="muted-note">Checking…</span> : null}
                  {idLabel ? (
                    <span className={`muted-note ${idAvailable ? 'ok-text' : 'err-text'}`}>{idLabel}</span>
                  ) : null}
                </label>
                <label className="field">
                  <span>Password *</span>
                  <input
                    type="password"
                    value={draft.password}
                    onChange={(e) => patch({ password: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span>Confirm password *</span>
                  <input
                    type="password"
                    value={draft.confirmPassword}
                    onChange={(e) => patch({ confirmPassword: e.target.value })}
                  />
                </label>
              </>
            ) : null}

            {step === 5 ? (
              <>
                <p>
                  <strong>Select all service categories that you want to provide</strong>
                </p>
                {categoriesError ? <div className="form-error">{categoriesError}</div> : null}
                {!categoriesError && categories.length === 0 ? (
                  <p className="muted-note">
                    No service categories yet. Add some in the Services section first.
                  </p>
                ) : null}
                <div className="tech-service-pick-list">
                  {categories.map((category) => {
                    const selected = draft.serviceCategoryIds.includes(category.id)
                    return (
                      <label
                        key={category.id}
                        className={`tech-service-pick ${selected ? 'selected' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleCategory(category.id)}
                        />
                        {category.image ? (
                          <img src={category.image} alt="" />
                        ) : (
                          <span
                            className="tech-service-pick-fallback"
                            style={{ background: category.color || '#2563EB' }}
                          />
                        )}
                        <span>
                          <strong>{category.name}</strong>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </>
            ) : null}

            {step === 6 ? (
              <>
                <p className="muted-note">
                  Daily window when this partner can accept incoming service requests.
                </p>
                <div className="tech-wizard-two-col">
                  <label className="field">
                    <span>Starts *</span>
                    <input
                      type="time"
                      value={draft.acceptanceWindowStart}
                      onChange={(e) => patch({ acceptanceWindowStart: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Ends *</span>
                    <input
                      type="time"
                      value={draft.acceptanceWindowEnd}
                      onChange={(e) => patch({ acceptanceWindowEnd: e.target.value })}
                    />
                  </label>
                </div>
              </>
            ) : null}

            {step === 7 ? (
              <>
                <label className="field">
                  <span>Account number *</span>
                  <input
                    value={draft.accountNumber}
                    onChange={(e) => patch({ accountNumber: e.target.value })}
                  />
                </label>
                <label className="field">
                  <span>IFSC *</span>
                  <input
                    value={draft.ifsc}
                    onChange={(e) => patch({ ifsc: e.target.value.toUpperCase() })}
                  />
                </label>
                <label className="field">
                  <span>UPI ID *</span>
                  <input value={draft.upiId} onChange={(e) => patch({ upiId: e.target.value })} />
                </label>
              </>
            ) : null}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          {step > 0 ? (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={saving || uploading}
              onClick={() => {
                setStep((s) => s - 1)
                setError('')
              }}
            >
              Back
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || uploading}
            onClick={() => void goNext()}
          >
            {saving ? 'Saving…' : step === STEPS.length - 1 ? 'Finish' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}
