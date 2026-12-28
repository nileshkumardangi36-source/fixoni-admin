import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useMediaVisible } from './useMediaVisible'
import { ArrowDown, ArrowUp, Trash2, Film } from 'lucide-react'
import { uploadImage, uploadVideo, type UploadFolder } from '../../api/uploads'
import { isVideoFile } from '../../utils/imageFile'
import { ImageUploadZone } from '../products/ImageUploadZone'
import type { TimelineSlide } from '../../types'
export type { TimelineSlide } from '../../types'
import './timeline-editor.css'

export function timelineFrameStyle(slide: TimelineSlide): CSSProperties {
  const origin = (slide.x ?? .5) * 100 + '% ' + (slide.y ?? .5) * 100 + '%'
  return {
    display: 'block', width: '100%', height: '100%', objectFit: 'cover',
    objectPosition: origin, transformOrigin: origin, transform: 'scale(' + (slide.zoom ?? 1) + ')',
  }
}

type Props = {
  slides: TimelineSlide[]
  onChange: (slides: TimelineSlide[]) => void
  aspectRatio: number
  folder: UploadFolder
  onBusyChange?: (busy: boolean) => void
  maxSlides?: number
  fields?: (i: number) => ReactNode
}

export function TimelineEditor({ slides, onChange, aspectRatio, folder, onBusyChange, maxSlides = 12, fields }: Props) {
  const [selection, select] = useState(0)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const index = Math.min(selection, Math.max(0, slides.length - 1))
  const current = slides[index]
  const frame = useRef<HTMLDivElement>(null)
  const visible = useMediaVisible(frame, current?.type === 'video')
  const remaining = maxSlides - slides.length
  function append(added: TimelineSlide[]) {
    if (!added.length) return
    select(slides.length)
    onChange([...slides, ...added])
  }
  function fits(count: number) {
    setError(count > remaining ? 'Choose up to ' + remaining + ' more files for this gallery.' : '')
    return count <= remaining
  }
  async function upload(files: FileList | File[]) {
    if (!fits(files.length)) return
    const added: TimelineSlide[] = []
    const errors: string[] = []
    onBusyChange?.(true)
    try {
      for (const [i, file] of Array.from(files).entries()) {
        setProgress('Uploading ' + (i + 1) + ' of ' + files.length)
        try {
          const video = isVideoFile(file)
          const { data } = video
            ? await uploadVideo(file, folder)
            : await uploadImage(file, folder, aspectRatio === 3 ? 1620 : 1920)
          added.push({ type: video ? 'video' : 'image', url: data.playbackUrl || data.url, posterUrl: data.thumbnailUrl })
        } catch (e) {
          errors.push(file.name + ' · ' + (e instanceof Error ? e.message : 'Upload failed'))
        }
      }
      append(added)
      setError(errors.join('\n'))
    } finally {
      setProgress('')
      onBusyChange?.(false)
    }
  }
  function patch(changes: Partial<TimelineSlide>) {
    onChange(slides.map((slide, i) => i === index ? { ...slide, ...changes } : slide))
  }
  function move(target: number) {
    const next = slides.slice()
    next.splice(target, 0, ...next.splice(index, 1))
    select(target)
    onChange(next)
  }
  function slider(label: string, field: 'x'|'y'|'zoom'|'durationSeconds', initial: number, min: number, max: number, step: number) {
    const value = current[field] ?? initial
    return <label>{label} · {field === 'durationSeconds' ? value + ' s' : Math.round(100 * value) + '%'}
      <input type="range" value={value} min={min} max={max} step={step} onChange={e => patch({ [field]: +e.target.value })}/>
    </label>
  }
  return <div className="tl-editor">
    {remaining > 0 && <ImageUploadZone accept="media" variant="panel" multiple uploading={!!progress}
      label="Add photos or videos" hint="Select multiple files or drop them here" onFiles={upload}
      onExisting={assets => {
        if (fits(assets.length)) append(assets.map(a => ({ type: a.resourceType === 'video' ? 'video' : 'image', url: a.playbackUrl || a.url, posterUrl: a.thumbnailUrl })))
      }}/>}
    <small>Aspect ratio <strong>{aspectRatio === 3 ? '3:1' : '16:9'}</strong> · Recommended {aspectRatio === 3 ? '1620 × 540' : '1920 × 1080'} px<br/>
      {slides.length} of {maxSlides} slides · 8 MB per image, 40 MB per video</small>
    {progress && <small role="status">{progress}</small>}
    {error && <div role="alert">{error}</div>}
    {current && <div className="tl-fields" inert={!!progress}>
      <div className="tl-thumbs">{slides.map((slide, i) =>
        <button key={i} type="button" aria-pressed={i === index} aria-label={'Edit slide ' + (i + 1)} onClick={() => select(i)}>
          {(slide.type === 'image' || slide.posterUrl) && <img alt="" src={slide.type === 'image' ? slide.url : slide.posterUrl}/>}
          <span>{slide.type === 'video' && <Film size={12}/>}{i + 1}</span>
        </button>)}</div>
      <div className="tl-actions">
        <strong>Slide {index + 1} · {current.type}</strong>
        <button type="button" title="Move earlier" disabled={!index} onClick={() => move(index - 1)}><ArrowUp size={16}/></button>
        <button type="button" title="Move later" disabled={index === slides.length - 1} onClick={() => move(index + 1)}><ArrowDown size={16}/></button>
        <button type="button" title="Remove slide" onClick={() => { onChange(slides.filter((_, i) => i !== index)); select(Math.max(0, index - 1)); setError('') }}><Trash2 size={16}/></button>
      </div>
      <div ref={frame} style={{ aspectRatio, overflow: 'hidden', borderRadius: 10 }}>
        {current.type === 'video' ? (visible ? <video key={current.url} muted autoPlay loop playsInline src={current.url} poster={current.posterUrl} style={timelineFrameStyle(current)}/> :
          <img alt="" src={current.posterUrl} style={timelineFrameStyle(current)}/>) :
          <img alt="Slide framing" src={current.url} style={timelineFrameStyle(current)}/>}
      </div>
      {current.type === 'image' ? slider('Display time', 'durationSeconds', 5, 2, 15, 1) : <small>Plays muted for the full video duration.</small>}
      <details>
        <summary>Adjust framing</summary>
        {slider('Zoom', 'zoom', 1, 1, 3, .05)}
        {slider('Horizontal position', 'x', .5, 0, 1, .01)}
        {slider('Vertical position', 'y', .5, 0, 1, .01)}
        <button type="button" onClick={() => patch({ x: .5, y: .5, zoom: 1 })}>Reset framing</button>
      </details>
      {fields?.(index)}
    </div>}
  </div>
}
