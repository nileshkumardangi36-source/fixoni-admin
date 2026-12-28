import { useCallback, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { ImagePlus, Images, LoaderCircle, UploadCloud, Video } from 'lucide-react'
import { IMAGE_ACCEPT, MEDIA_ACCEPT, isImageFile, isVideoFile } from '../../utils/imageFile'
import type { AdminMediaAsset } from '../../api/uploads'
import { AdminMediaLibraryModal } from './AdminMediaLibraryModal'
import { useAdminImageIntake } from './useAdminImageIntake'

type Props = {
  squareSize?: number
  uploading?: boolean
  multiple?: boolean
  disabled?: boolean
  label?: string
  hint?: string
  variant?: 'tile' | 'panel'
  className?: string
  /** image | video | both */
  accept?: 'image' | 'video' | 'media'
  children?: ReactNode
  onFiles: (files: FileList | File[]) => void | Promise<void>
  onExisting?: (assets: AdminMediaAsset[]) => void | Promise<void>
  allowExisting?: boolean
}

function matchesAccept(file: File, accept: Props['accept']) {
  if (accept === 'video') return isVideoFile(file)
  if (accept === 'media') return isImageFile(file) || isVideoFile(file)
  return isImageFile(file)
}

export function ImageUploadZone({
  squareSize,
  uploading = false,
  multiple = false,
  disabled = false,
  label = 'Upload image',
  hint = 'JPG, PNG, WebP, GIF, AVIF, HEIC · drag & drop or click',
  variant = 'tile',
  className = '',
  accept = 'image',
  children,
  onFiles,
  onExisting,
  allowExisting = true,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const { processFiles, metadataDialog } = useAdminImageIntake({ onFiles, multiple, squareSize })

  const takeFiles = useCallback(
    (list: FileList | File[] | null | undefined) => {
      if (!list) return []
      return Array.from(list).filter((file) => matchesAccept(file, accept))
    },
    [accept],
  )

  const handleDrop = useCallback(
    async (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      e.stopPropagation()
      setDragging(false)
      if (disabled || uploading) return
      const files = takeFiles(e.dataTransfer.files)
      if (!files.length) return
      await processFiles(multiple ? files : files.slice(0, 1))
    },
    [disabled, uploading, multiple, processFiles, takeFiles],
  )

  const acceptAttr =
    accept === 'video' ? 'video/*,.mp4,.webm,.mov,.m4v' : accept === 'media' ? MEDIA_ACCEPT : IMAGE_ACCEPT

  return (
    <div
      className={`upload-dropzone upload-dropzone-${variant} ${dragging ? 'dragging' : ''} ${className}`}
      onDragEnter={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!disabled && !uploading) setDragging(true)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!disabled && !uploading) setDragging(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setDragging(false)
      }}
      onDrop={handleDrop}
    >
      {children}
      <div className={`upload-actions-row ${variant === 'panel' ? 'upload-actions-row-panel' : ''}`}>
        <button
          type="button"
          className={variant === 'panel' ? 'upload-panel' : 'upload-tile'}
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <LoaderCircle className="spin" size={variant === 'panel' ? 22 : 18} />
          ) : accept === 'video' ? (
            <Video size={variant === 'panel' ? 22 : 18} />
          ) : variant === 'panel' ? (
            <UploadCloud size={22} />
          ) : (
            <ImagePlus size={18} />
          )}
          <span className="upload-panel-title">{uploading ? 'Uploading…' : label}</span>
          {variant === 'panel' ? <span className="upload-hint">{hint}</span> : <span className="upload-hint">or drag & drop</span>}
        </button>
        {allowExisting && onExisting ? (
          <button
            type="button"
            className={`use-existing-images-btn use-existing-images-btn-${variant}`}
            disabled={disabled || uploading}
            onClick={() => setLibraryOpen(true)}
          >
            <Images size={variant === 'panel' ? 20 : 17} />
            <span>Use existing {accept === 'video' ? 'videos' : accept === 'media' ? 'media' : 'images'}</span>
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        multiple={multiple}
        hidden
        onChange={(e) => {
          const files = takeFiles(e.target.files)
          if (files.length) void processFiles(multiple ? files : files.slice(0, 1))
          e.target.value = ''
        }}
      />
      {metadataDialog}
      {onExisting ? (
        <AdminMediaLibraryModal
          open={libraryOpen}
          multiple={multiple}
          mediaType={accept}
          onClose={() => setLibraryOpen(false)}
          onUse={onExisting}
        />
      ) : null}
    </div>
  )
}
