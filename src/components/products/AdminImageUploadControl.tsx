import type { AdminMediaAsset } from '../../api/uploads'
import { ImageUploadZone } from './ImageUploadZone'

type Props = {
  label?: string
  busy?: boolean
  accept?: 'image' | 'video' | 'media'
  multiple?: boolean
  allowExisting?: boolean
  onFiles: (files: FileList | File[]) => void | Promise<void>
  onExisting?: (assets: AdminMediaAsset[]) => void | Promise<void>
}

export function AdminImageUploadControl({
  label = 'Upload image',
  busy = false,
  accept = 'image',
  multiple = false,
  allowExisting = true,
  onFiles,
  onExisting,
}: Props) {
  return (
    <ImageUploadZone
      className="admin-compact-upload"
      variant="panel"
      uploading={busy}
      accept={accept}
      multiple={multiple}
      label={label}
      hint={accept === 'video' ? 'Drop a video or click to browse' : accept === 'media' ? 'Drop an image or video, or click to browse' : 'Drop an image or click to browse'}
      allowExisting={allowExisting}
      onFiles={onFiles}
      onExisting={onExisting}
    />
  )
}
