import { Image as ImageIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchAdminService, updateAdminService } from '../../api/services'
import { uploadImage } from '../../api/uploads'
import type { TechnicianService } from '../../types'
import { ImageUploadZone } from '../products/ImageUploadZone'
import { showToast } from '../Toast'
import './serviceCardPhoto.css'

type Props = {
  value: string
  artwork: Pick<TechnicianService, 'bannerUrl' | 'detailImageUrl' | 'iconUrl'>
  uploading: boolean
  disabled: boolean
  onChange: (url: string) => void
  onUpload: (files: FileList | File[]) => void
}

export function ServiceCardPhoto({ value, artwork, uploading, disabled, onChange, onUpload }: Props) {
  // Match the customer catalog's image priority and centre crop, including older services.
  const preview = [value, artwork.bannerUrl, artwork.detailImageUrl, artwork.iconUrl]
    .map(url => url?.trim())
    .find(url => url && !/^(blob:|data:)/i.test(url))

  return (
    <div className="service-card-photo" role="group" aria-label="Service card photo">
      <div className="service-card-photo-preview">
        {preview ? <img src={preview} alt="Service card preview" /> : <ImageIcon size={26} aria-hidden />}
      </div>
      <div className="service-card-photo-controls">
        <ImageUploadZone
          label={value ? 'Replace photo' : 'Upload photo'}
          className="admin-compact-upload"
          variant="panel"
          uploading={uploading}
          disabled={disabled}
          onFiles={onUpload}
          onExisting={assets => { if (assets[0]) onChange(assets[0].url) }}
        />
        <p className="service-card-photo-hint">
          Aspect ratio <strong>5:4 landscape</strong> · Recommended size <strong>1000 × 800 px</strong>
        </p>
        {value ? (
          <button className="btn btn-ghost btn-sm" type="button" disabled={disabled || uploading} onClick={() => onChange('')}>
            Remove card photo
          </button>
        ) : (
          <p className="service-card-photo-hint">{preview ? 'Showing the existing service image.' : 'No card photo yet.'}</p>
        )}
      </div>
    </div>
  )
}

// Card photos belong to the catalog, outside the versioned Studio draft.
export function StudioCardPhoto({ serviceId }: { serviceId: string }) {
  const [service, setService] = useState<TechnicianService | null>(null)
  const [photo, setPhoto] = useState('')
  const [failed, setFailed] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (failed) return
    let active = true
    fetchAdminService(serviceId).then(({ data }) => {
      if (!active) return
      setService(data)
      setPhoto(data.gridImageUrl || '')
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [serviceId, failed])

  async function upload(files: FileList | File[]) {
    if (!files[0]) return
    setUploading(true)
    try {
      const result = await uploadImage(files[0], 'technician-services')
      setPhoto(result.data.url)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Photo upload failed', 'error')
    } finally {
      setUploading(false)
    }
  }

  async function save() {
    setSaving(true)
    try {
      const { data } = await updateAdminService(serviceId, { gridImageUrl: photo })
      setService(data)
      setPhoto(data.gridImageUrl || '')
      showToast('Service card photo saved', 'success')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not save card photo', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="studio-card-photo">
      <div className="studio-section-heading">
        <h3>Service card photo</h3>
        <p>All services and Categories share this photo. Saving here updates only the live card photo. Your draft stays unchanged.</p>
      </div>
      {failed ? (
        <div role="alert">Couldn’t load the card photo. <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFailed(false)}>Retry</button></div>
      ) : !service ? <span role="status">Loading card photo…</span> : (
        <>
          <ServiceCardPhoto value={photo} artwork={service} uploading={uploading} disabled={saving} onChange={setPhoto} onUpload={upload} />
          {photo !== (service.gridImageUrl || '') && (
            <div className="studio-media-actions">
              <button type="button" className="btn btn-primary btn-sm" disabled={saving || uploading} onClick={save}>
                {saving ? 'Saving…' : 'Save card photo'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={saving || uploading} onClick={() => setPhoto(service.gridImageUrl || '')}>
                Discard
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
