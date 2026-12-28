import { useEffect, useState, type KeyboardEvent } from 'react'
import { ImageIcon, Tag, Video } from 'lucide-react'
import { setAdminUploadMetadata } from '../../utils/adminMediaUploadSession'
import { isImageFile, isVideoFile } from '../../utils/imageFile'
import { showToast } from '../Toast'
import { Modal } from '../ui/Modal'

type Options = {
  squareSize?: number
  onFiles: (files: FileList | File[]) => void | Promise<void>
  multiple?: boolean
}

function defaultName(file: File) {
  return file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
}

function parseTags(value: string) {
  return value
    .split(',')
    .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40))
    .filter(Boolean)
}

const initialFrame = { crop: false, zoom: 1, x: 50, y: 50 }

async function squareImage(file: File, size: number, frame: typeof initialFrame) {
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const side = Math.min(image.width, image.height)
    canvas.width = canvas.height = Math.min(size, side)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Image editor unavailable')
    const source = side / frame.zoom
    ctx.drawImage(image, (image.width-source)*frame.x/100, (image.height-source)*frame.y/100, source, source, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', .92))
    if (!blob) throw new Error('Image export failed')
    return new File([blob], defaultName(file) + (blob.type === 'image/webp' ? '.webp' : '.png'), { type: blob.type })
  } finally {
    image.close()
  }
}

export function useAdminImageIntake({ onFiles, multiple = false, squareSize }: Options) {
  const [frame, setFrame] = useState(initialFrame)
  const [processing, setProcessing] = useState(false)
  const [pending, setPending] = useState<File[]>([])
  const [cursor, setCursor] = useState(-1)
  const [name, setName] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [validation, setValidation] = useState('')
  const current = cursor >= 0 ? pending[cursor] : null
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    if (!current || (!isImageFile(current) && !isVideoFile(current))) {
      setPreviewUrl('')
      return
    }
    const url = URL.createObjectURL(current)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [current])

  function startAt(files: File[], index: number) {
    setFrame(initialFrame)
    const file = files[index]
    setCursor(index)
    setName(defaultName(file))
    setTags([])
    setTagInput('')
    setValidation('')
  }

  async function processFiles(input: FileList | File[]) {
    const files = (multiple ? Array.from(input) : Array.from(input).slice(0, 1))
    if (!files.length) return
    const firstMedia = files.findIndex((file) => isImageFile(file) || isVideoFile(file))
    if (firstMedia < 0) return
    setPending(files)
    startAt(files, firstMedia)
  }

  function addPendingTags() {
    const additions = parseTags(tagInput)
    if (!additions.length) return tags
    const next = [...new Set([...tags, ...additions])].slice(0, 20)
    setTags(next)
    setTagInput('')
    return next
  }

  function handleTagKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addPendingTags()
    }
    if (event.key === 'Backspace' && !tagInput && tags.length) {
      setTags((currentTags) => currentTags.slice(0, -1))
    }
  }

  async function saveMetadata() {
    if (!current) return
    const cleanedName = name.trim().replace(/\s+/g, ' ').slice(0, 120)
    const cleanedTags = [...new Set([...tags, ...parseTags(tagInput)])].slice(0, 20)
    if (!cleanedName || !cleanedTags.length) {
      setValidation('Media name and at least one tag are required.')
      return
    }
    let output = current
    if (frame.crop && squareSize && isImageFile(current)) {
      setProcessing(true)
      try {
        output = await squareImage(current, squareSize, frame)
      } catch {
        setValidation('Could not crop this image. Use Fit original or choose another file.')
        return
      } finally {
        setProcessing(false)
      }
    }
    setAdminUploadMetadata(output, { name: cleanedName, tags: cleanedTags })
    const files = pending.map((file, index) => index === cursor ? output : file)
    const nextMedia = files.findIndex((file, index) => index > cursor && (isImageFile(file) || isVideoFile(file)))
    if (nextMedia >= 0) {
      setPending(files)
      startAt(files, nextMedia)
      return
    }
    setCursor(-1)
    setPending([])
    await onFiles(files)
  }

  function cancelMetadata() {
    if (processing) return
    setCursor(-1)
    setPending([])
    showToast('Media upload cancelled. Add a name and at least one tag to upload.', 'error')
  }

  const mediaCount = pending.filter((file) => isImageFile(file) || isVideoFile(file)).length
  const currentMediaNumber = pending.slice(0, cursor + 1).filter((file) => isImageFile(file) || isVideoFile(file)).length
  const currentIsVideo = Boolean(current && isVideoFile(current))

  const metadataDialog = (
    <Modal
      open={Boolean(current)}
      onClose={cancelMetadata}
      title={`Add ${currentIsVideo ? 'video' : 'image'} details`}
      subtitle="Required details make this media easy to find and reuse in the Admin Media Library."
      size="md"
      className="admin-image-metadata-modal"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={cancelMetadata}>Cancel upload</button>
          <button type="button" disabled={processing} className="btn btn-primary" onClick={() => void saveMetadata()}>
            {processing ? 'Preparing…' : currentMediaNumber < mediaCount ? 'Save & next file' : 'Save & upload'}
          </button>
        </>
      }
    >
      <div className="admin-image-metadata-layout">
        <div className="admin-image-metadata-preview">
          {previewUrl ? currentIsVideo ? <video src={previewUrl} controls playsInline preload="metadata" /> : <img src={previewUrl} alt="Upload preview" style={frame.crop ? {objectFit:'cover',objectPosition:frame.x+'% '+frame.y+'%',transform:'scale('+frame.zoom+')',transformOrigin:frame.x+'% '+frame.y+'%'} : undefined} /> : currentIsVideo ? <Video size={32} /> : <ImageIcon size={32} />}
          {mediaCount > 1 ? <span>File {currentMediaNumber} of {mediaCount}</span> : null}
        </div>
        <div className="admin-image-metadata-fields">
          {squareSize && !currentIsVideo && <fieldset disabled={processing} style={{border:0,padding:0,margin:0,display:'grid',gap:8}}>
            <select aria-label="Image framing" className="input" value={frame.crop ? 'crop' : 'fit'} onChange={e=>setFrame({...frame,crop:e.target.value==='crop'})}>
              <option value="fit">Fit original</option><option value="crop">Crop to square</option>
            </select>
            {frame.crop && (['zoom','x','y'] as const).map(key=><label key={key} style={{display:'grid',gridTemplateColumns:'90px 1fr',fontSize:13}}>
              {{zoom:'Zoom',x:'Horizontal',y:'Vertical'}[key]}
              <input type="range" min={key==='zoom'?1:0} max={key==='zoom'?4:100} step={key==='zoom'?.05:1} value={frame[key]} onChange={e=>setFrame({...frame,[key]:Number(e.target.value)})} />
            </label>)}
          </fieldset>}
          <label className="field-label" htmlFor="admin-image-name">{currentIsVideo ? 'Video' : 'Image'} name <span aria-hidden>*</span></label>
          <input
            id="admin-image-name"
            className="input"
            value={name}
            maxLength={120}
            onChange={(event) => { setName(event.target.value); setValidation('') }}
            placeholder="e.g. Summer sale hero banner"
            autoFocus
          />
          <label className="field-label" htmlFor="admin-image-tags">Tags <span aria-hidden>*</span></label>
          <div className="admin-tag-input-wrap">
            <Tag size={17} />
            <div className="admin-tag-chips">
              {tags.map((tag) => (
                <button key={tag} type="button" className="admin-tag-chip" title="Remove tag" onClick={() => setTags((items) => items.filter((item) => item !== tag))}>{tag} ×</button>
              ))}
              <input
                id="admin-image-tags"
                value={tagInput}
                onChange={(event) => { setTagInput(event.target.value); setValidation('') }}
                onKeyDown={handleTagKey}
                onBlur={addPendingTags}
                placeholder={tags.length ? 'Add another tag' : 'Type a tag, then press Enter'}
              />
            </div>
          </div>
          <p className="muted-note">Use commas or Enter to add multiple tags. Up to 20 tags.</p>
          {validation ? <p className="form-error" role="alert">{validation}</p> : null}
        </div>
      </div>
    </Modal>
  )

  return { processFiles, metadataDialog }
}
