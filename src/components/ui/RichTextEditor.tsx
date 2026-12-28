import { useEffect, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from 'react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Eye,
  Image as ImageIcon,
  Images,
  Italic,
  List,
  ListOrdered,
  Link2,
  Pencil,
  RemoveFormatting,
} from 'lucide-react'
import { uploadImage } from '../../api/uploads'
import { showToast } from '../Toast'
import { useAdminImageIntake } from '../products/useAdminImageIntake'
import { AdminMediaLibraryModal } from '../products/AdminMediaLibraryModal'

const BLOCKS = [
  { value: 'p', label: 'Paragraph' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
  { value: 'h4', label: 'Heading 4' },
  { value: 'h5', label: 'Heading 5' },
  { value: 'h6', label: 'Heading 6' },
  { value: 'pre', label: 'Preformatted' },
] as const

const PRESET_COLORS = [
  ['#FFF4C2', '#FFE08A', '#F8C9C6', '#E4D4F0', '#D6E8FF'],
  ['#7CB342', '#F08A3A', '#E53935', '#8E6BA8', '#5B8FD9'],
  ['#FFFFFF', '#F3F4F6', '#D1D5DB', '#9CA3AF', '#4B5563'],
]

const UL_STYLES = [
  { value: 'disc', label: '●' },
  { value: 'circle', label: '○' },
  { value: 'square', label: '■' },
] as const

const OL_STYLES = [
  { value: 'decimal', sample: '1.' },
  { value: 'lower-alpha', sample: 'a.' },
  { value: 'lower-greek', sample: 'α.' },
  { value: 'lower-roman', sample: 'i.' },
  { value: 'upper-alpha', sample: 'A.' },
  { value: 'upper-roman', sample: 'I.' },
] as const

function nextSample(sample: string) {
  if (sample === 'a.') return 'b.'
  if (sample === 'A.') return 'B.'
  if (sample === 'i.') return 'ii.'
  if (sample === 'I.') return 'II.'
  if (sample === 'α.') return 'β.'
  return '2.'
}

function thirdSample(sample: string) {
  if (sample === 'a.') return 'c.'
  if (sample === 'A.') return 'C.'
  if (sample === 'i.') return 'iii.'
  if (sample === 'I.') return 'III.'
  if (sample === 'α.') return 'γ.'
  return '3.'
}

type Props = {
  label?: string
  value: string
  onChange: (html: string) => void
  placeholder?: string
}

function wordCount(html: string) {
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return 0
  return text.split(' ').length
}

function preserveBlankEditorBlocks(html: string) {
  return html.replace(/<(p|div)([^>]*)>(?:\s|&nbsp;|&#160;)*<\/\1>/gi, '<$1$2><br></$1>')
}

function currentPath(node: Node | null) {
  const tags: string[] = []
  let current: Node | null = node
  while (current && current instanceof HTMLElement) {
    if (current.dataset.richEditor === 'body') break
    tags.push(current.tagName.toLowerCase())
    current = current.parentNode
  }
  return tags.reverse().join(' > ') || 'p'
}

export function RichTextEditor({ label, value, onChange, placeholder = 'Your content goes here...' }: Props) {
  const rteRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const editedImageRef = useRef<HTMLImageElement | null>(null)
  const [sourceMode, setSourceMode] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [colorOpen, setColorOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [custom, setCustom] = useState({ hex: '000000', r: '0', g: '0', b: '0', hue: 0, sat: 1, val: 1 })
  const [block, setBlock] = useState('p')
  const [blockOpen, setBlockOpen] = useState(false)
  const [ulOpen, setUlOpen] = useState(false)
  const [olOpen, setOlOpen] = useState(false)
  const [path, setPath] = useState('p')
  const [activeColor, setActiveColor] = useState('#E6B422')
  const [imageEditButton, setImageEditButton] = useState<{ top: number; left: number } | null>(null)
  const [imageRadiusOpen, setImageRadiusOpen] = useState(false)
  const [imageRadius, setImageRadius] = useState(8)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkLabel, setLinkLabel] = useState('Learn more')
  const [linkUrl, setLinkUrl] = useState('')
  const savedSelRef = useRef<Range | null>(null)
  const [states, setStates] = useState({
    bold: false,
    italic: false,
    left: false,
    center: false,
    right: false,
    justify: false,
    ul: false,
    ol: false,
  })

  useEffect(() => {
    const el = editorRef.current
    if (!el || sourceMode) return
    if (el.innerHTML !== value) {
      el.innerHTML = value || ''
    }
  }, [value, sourceMode])

  function emitFromEditor() {
    const html = editorRef.current?.innerHTML || ''
    onChange(html === '<br>' ? '' : preserveBlankEditorBlocks(html))
  }

  function imageMarkup(url: string) {
    return `<img src="${url}" alt="" style="border-radius: 8px">`
  }

  function selectEditorImage(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target
    if (!(target instanceof HTMLImageElement)) {
      setImageEditButton(null)
      editedImageRef.current = null
      return
    }
    const shell = rteRef.current
    if (!shell) return
    const imageRect = target.getBoundingClientRect()
    const shellRect = shell.getBoundingClientRect()
    editedImageRef.current = target
    setImageEditButton({
      top: imageRect.top - shellRect.top + 10,
      left: Math.max(10, imageRect.right - shellRect.left - 58),
    })
  }

  function openImageRadiusEditor() {
    const image = editedImageRef.current
    if (!image) return
    const parsed = Number.parseFloat(image.style.borderRadius)
    setImageRadius(Number.isFinite(parsed) ? Math.max(0, Math.min(40, parsed)) : 8)
    setImageRadiusOpen(true)
  }

  function applyImageRadius() {
    const image = editedImageRef.current
    if (!image || !editorRef.current?.contains(image)) {
      setImageRadiusOpen(false)
      setImageEditButton(null)
      return
    }
    image.style.borderRadius = `${imageRadius}px`
    emitFromEditor()
    setImageRadiusOpen(false)
    showToast(`Image corners set to ${imageRadius}px`, 'success')
  }

  function run(command: string, arg?: string) {
    editorRef.current?.focus()
    document.execCommand(command, false, arg)
    refreshUi()
    emitFromEditor()
  }

  function refreshUi() {
    const sel = window.getSelection()
    setPath(currentPath(sel?.anchorNode || editorRef.current))
    setStates({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      left: document.queryCommandState('justifyLeft'),
      center: document.queryCommandState('justifyCenter'),
      right: document.queryCommandState('justifyRight'),
      justify: document.queryCommandState('justifyFull'),
      ul: document.queryCommandState('insertUnorderedList'),
      ol: document.queryCommandState('insertOrderedList'),
    })
    try {
      const value = document.queryCommandValue('formatBlock').replace(/[<>]/g, '').toLowerCase()
      if (value) setBlock(value === 'pre' ? 'pre' : value)
    } catch {
      /* ignore */
    }
  }

  function saveSelection() {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0) {
      savedSelRef.current = sel.getRangeAt(0).cloneRange()
    }
  }

  function restoreSelection() {
    const range = savedSelRef.current
    if (range) {
      editorRef.current?.focus()
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
    }
  }

  function applyColor(hex: string) {
    setActiveColor(hex)
    restoreSelection()
    document.execCommand('foreColor', false, hex)
    refreshUi()
    emitFromEditor()
    setColorOpen(false)
    setCustomOpen(false)
  }

  function applyList(ordered: boolean, style: string) {
    run(ordered ? 'insertOrderedList' : 'insertUnorderedList')
    const sel = window.getSelection()
    const node = sel?.anchorNode instanceof Element ? sel.anchorNode : sel?.anchorNode?.parentElement
    const list = node?.closest(ordered ? 'ol' : 'ul') as HTMLElement | null
    if (list) list.style.listStyleType = style
    emitFromEditor()
    setUlOpen(false)
    setOlOpen(false)
  }

  async function handleImage(file?: File) {
    if (!file) return
    try {
      const result = await uploadImage(file, 'descriptions')
      restoreSelection()
      run('insertHTML', imageMarkup(result.data.url))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed', 'error')
    }
  }

  function openLinkEditor() {
    saveSelection()
    const selectedText = window.getSelection()?.toString().trim()
    setLinkLabel(selectedText || 'Learn more')
    setLinkUrl('')
    setLinkOpen(true)
  }

  function insertLink() {
    const label = linkLabel.trim()
    let parsed: URL
    try {
      parsed = new URL(linkUrl.trim())
    } catch {
      showToast('Enter a valid link starting with http:// or https://', 'error')
      return
    }
    if (!label || !['http:', 'https:'].includes(parsed.protocol)) {
      showToast('Add CTA text and a valid http(s) link', 'error')
      return
    }
    const anchor = document.createElement('a')
    anchor.href = parsed.toString()
    anchor.target = '_blank'
    anchor.rel = 'noopener noreferrer'
    anchor.textContent = label
    restoreSelection()
    run('insertHTML', anchor.outerHTML)
    setLinkOpen(false)
    showToast('CTA link added', 'success')
  }

  const { processFiles: processImageFiles, metadataDialog } = useAdminImageIntake({
    onFiles: (files) => handleImage(Array.from(files)[0]),
  })

  function handleEditorDrop(event: DragEvent<HTMLDivElement>) {
    const files = Array.from(event.dataTransfer.files).filter((file) => file.type.startsWith('image/'))
    if (!files.length) return
    event.preventDefault()
    saveSelection()
    void processImageFiles(files.slice(0, 1))
  }

  function setCustomFromHex(hex: string) {
    const cleaned = hex.replace('#', '').slice(0, 6)
    const full = cleaned.padEnd(6, '0')
    const n = Number.parseInt(full, 16)
    const r = (n >> 16) & 255
    const g = (n >> 8) & 255
    const b = n & 255
    const hsv = rgbToHsv(r, g, b)
    setCustom({
      hex: full,
      r: String(r),
      g: String(g),
      b: String(b),
      hue: hsv.h,
      sat: hsv.s,
      val: hsv.v,
    })
  }

  const count = wordCount(value)

  return (
    <div className="field rich-field">
      {label ? <span>{label}</span> : null}
      <div className="rte" ref={rteRef}>
        <div className="rte-toolbar" role="toolbar">
          <div className="rte-dropdown">
            <button type="button" className="rte-btn rte-block" onClick={() => setBlockOpen((v) => !v)}>
              {BLOCKS.find((item) => item.value === block)?.label || 'Paragraph'}
            </button>
            {blockOpen ? (
              <div className="rte-menu">
                {BLOCKS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={item.value === block ? 'is-active' : ''}
                    onClick={() => {
                      run('formatBlock', item.value === 'pre' ? 'pre' : item.value)
                      setBlock(item.value)
                      setBlockOpen(false)
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <button type="button" className={`rte-icon ${states.bold ? 'is-on' : ''}`} onClick={() => run('bold')} title="Bold">
            <Bold size={16} />
          </button>
          <button type="button" className={`rte-icon ${states.italic ? 'is-on' : ''}`} onClick={() => run('italic')} title="Italic">
            <Italic size={16} />
          </button>

          <div className="rte-dropdown">
            <button type="button" className="rte-icon rte-color-btn" onClick={() => { saveSelection(); setColorOpen((v) => !v) }} title="Text color">
              <span className="rte-color-letter">A</span>
              <span className="rte-color-bar" style={{ background: activeColor }} />
            </button>
            {colorOpen ? (
              <div className="rte-color-pop">
                {PRESET_COLORS.map((row) => (
                  <div key={row.join()} className="rte-color-row">
                    {row.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`rte-swatch ${activeColor.toLowerCase() === hex.toLowerCase() ? 'is-on' : ''}`}
                        style={{ background: hex }}
                        onClick={() => applyColor(hex)}
                        aria-label={hex}
                      />
                    ))}
                  </div>
                ))}
                <div className="rte-color-row">
                  <button type="button" className="rte-swatch" style={{ background: '#111' }} onClick={() => applyColor('#111111')} />
                  <button type="button" className="rte-swatch rte-swatch-none" onClick={() => applyColor('#14201c')} title="Default" />
                  <button type="button" className="rte-swatch rte-swatch-more" onClick={() => { saveSelection(); setCustomFromHex(activeColor); setCustomOpen(true) }} title="Custom">
                    +
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <button type="button" className="rte-icon" onClick={() => run('removeFormat')} title="Clear formatting">
            <RemoveFormatting size={16} />
          </button>
          <button type="button" className="rte-icon" onClick={() => { saveSelection(); fileRef.current?.click() }} title="Insert image">
            <ImageIcon size={16} />
          </button>
          <button type="button" className="rte-icon rte-existing-image" onClick={() => { saveSelection(); setLibraryOpen(true) }} title="Use existing images" aria-label="Use existing images">
            <Images size={16} />
            <span>Use existing</span>
          </button>
          <button type="button" className="rte-icon" onClick={openLinkEditor} title="Insert CTA link" aria-label="Insert CTA link">
            <Link2 size={16} />
          </button>
          <button type="button" className={`rte-icon ${sourceMode ? 'is-on' : ''}`} onClick={() => setSourceMode((v) => !v)} title="Source">
            <Code size={16} />
          </button>

          <button type="button" className={`rte-icon ${states.left ? 'is-on' : ''}`} onClick={() => run('justifyLeft')} title="Align left">
            <AlignLeft size={16} />
          </button>
          <button type="button" className={`rte-icon ${states.center ? 'is-on' : ''}`} onClick={() => run('justifyCenter')} title="Align center">
            <AlignCenter size={16} />
          </button>
          <button type="button" className={`rte-icon ${states.right ? 'is-on' : ''}`} onClick={() => run('justifyRight')} title="Align right">
            <AlignRight size={16} />
          </button>
          <button type="button" className={`rte-icon ${states.justify ? 'is-on' : ''}`} onClick={() => run('justifyFull')} title="Justify">
            <AlignJustify size={16} />
          </button>

          <div className="rte-dropdown">
            <button type="button" className={`rte-icon ${states.ul ? 'is-on' : ''}`} onClick={() => setUlOpen((v) => !v)} title="Bulleted list">
              <List size={16} />
            </button>
            {ulOpen ? (
              <div className="rte-menu rte-menu-compact">
                {UL_STYLES.map((item) => (
                  <button key={item.value} type="button" onClick={() => applyList(false, item.value)}>
                    {item.label} List
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="rte-dropdown">
            <button type="button" className={`rte-icon ${states.ol ? 'is-on' : ''}`} onClick={() => setOlOpen((v) => !v)} title="Numbered list">
              <ListOrdered size={16} />
            </button>
            {olOpen ? (
              <div className="rte-menu rte-menu-compact">
                {OL_STYLES.map((item) => (
                  <button key={item.value} type="button" onClick={() => applyList(true, item.value)}>
                    {item.sample.replace('.', '') === '1'
                      ? '1. 2. 3.'
                      : `${item.sample} ${nextSample(item.sample)} ${thirdSample(item.sample)}`}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <button type="button" className="rte-icon rte-preview-btn" onClick={() => setPreviewOpen(true)} title="Preview">
            <Eye size={16} />
          </button>
        </div>

        {sourceMode ? (
          <textarea
            className="rte-source"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={8}
          />
        ) : (
          <div
            ref={editorRef}
            className="rte-body"
            contentEditable
            data-rich-editor="body"
            data-placeholder={placeholder}
            onInput={emitFromEditor}
            onKeyUp={refreshUi}
            onMouseUp={refreshUi}
            onClick={selectEditorImage}
            onMouseOver={selectEditorImage}
            onDragOver={(event) => {
              if (Array.from(event.dataTransfer.items).some((item) => item.kind === 'file' && item.type.startsWith('image/'))) {
                event.preventDefault()
              }
            }}
            onDrop={handleEditorDrop}
            suppressContentEditableWarning
          />
        )}

        {imageEditButton && !sourceMode ? (
          <button
            type="button"
            className="rte-image-edit-button"
            style={imageEditButton}
            onMouseDown={(event) => event.preventDefault()}
            onClick={openImageRadiusEditor}
            aria-label="Edit image corners"
            title="Edit image corners"
          >
            <Pencil size={13} />
            <span>Edit</span>
          </button>
        ) : null}

        <div className="rte-status">
          <span>{path || 'p'}</span>
          <span>
            {count} {count === 1 ? 'word' : 'words'}
          </span>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          if (e.target.files?.length) void processImageFiles(e.target.files)
          e.target.value = ''
        }}
      />

      {metadataDialog}
      <AdminMediaLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onUse={(assets) => {
          const asset = assets[0]
          if (!asset) return
          restoreSelection()
          run('insertHTML', imageMarkup(asset.url))
        }}
      />

      {imageRadiusOpen ? (
        <div className="modal-overlay rte-image-radius-overlay">
          <div className="modal-card rte-image-radius-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Edit image corners</h3>
                <p>Adjust how rounded this image appears in the service description.</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setImageRadiusOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              <div className="rte-radius-preview">
                <img src={editedImageRef.current?.src} alt="Border radius preview" style={{ borderRadius: `${imageRadius}px` }} />
              </div>
              <div className="rte-radius-control">
                <div><label htmlFor="description-image-radius">Border radius</label><output>{imageRadius}px</output></div>
                <input id="description-image-radius" type="range" min="0" max="40" step="1" value={imageRadius} onChange={(event) => setImageRadius(Number(event.target.value))} />
                <div className="rte-radius-presets">
                  {[0, 8, 16, 24, 32, 40].map((radius) => <button key={radius} type="button" className={imageRadius === radius ? 'is-active' : ''} onClick={() => setImageRadius(radius)}>{radius}px</button>)}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setImageRadiusOpen(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={applyImageRadius}>Apply corners</button>
            </div>
          </div>
        </div>
      ) : null}

      {linkOpen ? (
        <div className="modal-overlay rte-link-overlay">
          <div className="modal-card modal-card-sm rte-link-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Add CTA link</h3>
                <p>Customers see a clear label with an arrow, not the raw URL.</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setLinkOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body rte-link-form">
              <label className="field">
                <span>Link label / CTA</span>
                <input value={linkLabel} onChange={(event) => setLinkLabel(event.target.value)} placeholder="Learn more" autoFocus />
              </label>
              <label className="field">
                <span>Destination URL</span>
                <input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://example.com" inputMode="url" />
              </label>
              <div className="rte-link-preview" aria-label="Link preview">
                <span>Preview</span>
                <a>{linkLabel.trim() || 'Learn more'}</a>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setLinkOpen(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={insertLink}>Add link</button>
            </div>
          </div>
        </div>
      ) : null}

      {previewOpen ? (
        <div className="modal-overlay rich-preview-modal">
          <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Preview</h3>
              <button type="button" className="icon-btn" onClick={() => setPreviewOpen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="rich-preview" dangerouslySetInnerHTML={{ __html: value || '<p style="color:#adb5b0">No content to preview</p>' }} />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={() => setPreviewOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {customOpen ? (
        <div className="modal-overlay">
          <div className="modal-card modal-card-sm color-picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Color Picker</h3>
              <button type="button" className="icon-btn" onClick={() => setCustomOpen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="modal-body cp-grid">
              <div className="cp-left">
                <div
                  className="cp-sv"
                  style={{ background: `hsl(${custom.hue} 100% 50%)` }}
                  onMouseDown={(e) => {
                    const el = e.currentTarget
                    const pick = (ev: MouseEvent) => {
                      const rect = el.getBoundingClientRect()
                      const s = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width))
                      const v = Math.min(1, Math.max(0, 1 - (ev.clientY - rect.top) / rect.height))
                      applyHsv(custom.hue, s, v, setCustom)
                    }
                    pick(e.nativeEvent)
                    const onMove = (ev: MouseEvent) => pick(ev)
                    const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp) }
                    document.addEventListener('mousemove', onMove)
                    document.addEventListener('mouseup', onUp)
                  }}
                >
                  <div
                    className="cp-sv-cursor"
                    style={{ left: `${custom.sat * 100}%`, top: `${(1 - custom.val) * 100}%` }}
                  />
                </div>
                <div
                  className="cp-hue-track"
                  onMouseDown={(e) => {
                    const el = e.currentTarget
                    const pick = (ev: MouseEvent) => {
                      const rect = el.getBoundingClientRect()
                      const h = Math.round(Math.min(360, Math.max(0, ((ev.clientY - rect.top) / rect.height) * 360)))
                      applyHsv(h, custom.sat, custom.val, setCustom)
                    }
                    pick(e.nativeEvent)
                    const onMove = (ev: MouseEvent) => pick(ev)
                    const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp) }
                    document.addEventListener('mousemove', onMove)
                    document.addEventListener('mouseup', onUp)
                  }}
                >
                  <div className="cp-hue-thumb" style={{ top: `${(custom.hue / 360) * 100}%` }} />
                </div>
              </div>
              <div className="cp-right">
                {(['r', 'g', 'b'] as const).map((key) => (
                  <label key={key} className="cp-field">
                    <span>{key.toUpperCase()}</span>
                    <input
                      value={custom[key]}
                      onChange={(e) => {
                        const next = { ...custom, [key]: e.target.value.replace(/\D/g, '').slice(0, 3) }
                        const r = clampByte(next.r)
                        const g = clampByte(next.g)
                        const b = clampByte(next.b)
                        const hsv = rgbToHsv(r, g, b)
                        setCustom({ ...next, hex: [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join(''), hue: hsv.h, sat: hsv.s, val: hsv.v })
                      }}
                    />
                  </label>
                ))}
                <label className="cp-field">
                  <span>#</span>
                  <input
                    value={custom.hex}
                    onChange={(e) => setCustomFromHex(e.target.value)}
                  />
                </label>
                <div className="cp-preview" style={{ background: `#${custom.hex}` }} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setCustomOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={() => applyColor(`#${custom.hex}`)}>
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function clampByte(value: string) {
  return Math.min(255, Math.max(0, Number(value) || 0))
}


function applyHsv(
  h: number,
  s: number,
  v: number,
  setCustom: (next: { hex: string; r: string; g: string; b: string; hue: number; sat: number; val: number }) => void,
) {
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let r = 0
  let g = 0
  let b = 0
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const R = Math.round((r + m) * 255)
  const G = Math.round((g + m) * 255)
  const B = Math.round((b + m) * 255)
  setCustom({
    r: String(R),
    g: String(G),
    b: String(B),
    hex: [R, G, B].map((n) => n.toString(16).padStart(2, '0')).join(''),
    hue: h,
    sat: s,
    val: v,
  })
}

function rgbToHsv(r: number, g: number, b: number) {
  const r1 = r / 255, g1 = g / 255, b1 = b / 255
  const max = Math.max(r1, g1, b1), min = Math.min(r1, g1, b1)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === r1) h = ((g1 - b1) / d) % 6
    else if (max === g1) h = (b1 - r1) / d + 2
    else h = (r1 - g1) / d + 4
    h = Math.round(((h * 60) + 360) % 360)
  }
  const s = max === 0 ? 0 : d / max
  return { h, s, v: max }
}
