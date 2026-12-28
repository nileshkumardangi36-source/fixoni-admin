import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  GripVertical,
  ImagePlus,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Square,
  Tag,
  Trash2,
  Type,
  Undo2,
  Upload,
  Video,
  X,
} from 'lucide-react'
import {
  fetchHomeMainBanner,
  publishAd,
  updateAd,
  type AdCanvas,
  type AdCanvasPage,
  type Advertisement,
  type CanvasElement,
  type ShapeKind,
} from '../../api/ads'
import { fetchCategories } from '../../api/categories'
import { fetchActiveProducts } from '../../api/products'
import { deleteImage, uploadImage, uploadVideo } from '../../api/uploads'
import { showToast } from '../../components/Toast'
import { ShapeFill, ShapePicker } from '../../components/ads/ShapePicker'
import { AD_FONT_OPTIONS, DEFAULT_AD_FONT, adFontCss } from '../../components/ads/adFonts'
import { ImageThumb } from '../../components/products/ImageThumb'
import { ImageUploadZone } from '../../components/products/ImageUploadZone'
import { useAdminImageIntake } from '../../components/products/useAdminImageIntake'
import { isImageFile, isVideoFile } from '../../utils/imageFile'
import { AdminSelect } from '../../components/ui/AdminSelect'
import type { Category, Product } from '../../types'

const BOARD_W = 360
const BOARD_H = 190
const MAX_VIDEO_BYTES = 40 * 1024 * 1024

function isVideoMediaUrl(url: string) {
  return /\/video\/upload\//.test(url) || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)
}

function isRemoteMediaUrl(url: string) {
  return /^https?:\/\//.test(url)
}

function destroyMediaUrl(url: string) {
  if (!isRemoteMediaUrl(url)) return Promise.resolve()
  return deleteImage(url, isVideoMediaUrl(url) ? 'video' : 'image').catch(() => {})
}

/** Every uploaded asset the given cards still reference. */
function collectMediaUrls(pages: AdCanvasPage[]) {
  const urls = new Set<string>()
  for (const page of pages) {
    if (isRemoteMediaUrl(page.background.imageUrl)) urls.add(page.background.imageUrl)
    for (const el of page.elements) {
      if (isRemoteMediaUrl(el.imageUrl)) urls.add(el.imageUrl)
    }
  }
  return urls
}

function collectPageMediaUrls(page: AdCanvasPage) {
  return collectMediaUrls([page])
}

function mediaCounts(urls: Iterable<string>) {
  let images = 0
  let videos = 0
  for (const url of urls) {
    if (isVideoMediaUrl(url)) videos += 1
    else images += 1
  }
  return { images, videos, total: images + videos }
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

function clonePage(page: AdCanvasPage): AdCanvasPage {
  return JSON.parse(JSON.stringify(page)) as AdCanvasPage
}

function blankPage(): AdCanvasPage {
  return {
    id: uid('page'),
    stageBackgroundColor: '#E8DEF8',
    stageBackgroundColor2: '#C4B5E8',
    stageBackgroundType: 'solid',
    background: { type: 'color', color: '#E8DEF8', imageUrl: '' },
    elements: [],
  }
}

function normalizePages(
  canvas: AdCanvas | null | undefined,
  fallbackStage = '#E8DEF8',
): AdCanvasPage[] {
  if (canvas?.pages?.length) {
    return canvas.pages.map((page, index) => ({
      id: page.id || `page-${index + 1}`,
      stageBackgroundColor: page.stageBackgroundColor || fallbackStage,
      stageBackgroundColor2: page.stageBackgroundColor2 || page.stageBackgroundColor || '#C4B5E8',
      stageBackgroundType: page.stageBackgroundType === 'gradient' ? 'gradient' : 'solid',
      background: {
        type: page.background?.type === 'image' ? 'image' : 'color',
        color: page.background?.color || '#E8DEF8',
        imageUrl: page.background?.imageUrl || '',
      },
      elements: Array.isArray(page.elements)
        ? page.elements.map((el) => ({
            ...el,
            fontFamily: el.fontFamily || DEFAULT_AD_FONT,
            shapeKind: el.shapeKind || 'rectangle',
          }))
        : [],
    }))
  }
  if (canvas?.background || canvas?.elements) {
    return [
      {
        id: 'page-1',
        stageBackgroundColor: fallbackStage,
        stageBackgroundColor2: '#C4B5E8',
        stageBackgroundType: 'solid',
        background: {
          type: canvas.background?.type === 'image' ? 'image' : 'color',
          color: canvas.background?.color || '#E8DEF8',
          imageUrl: canvas.background?.imageUrl || '',
        },
        elements: Array.isArray(canvas.elements)
          ? canvas.elements.map((el) => ({
              ...el,
              fontFamily: el.fontFamily || DEFAULT_AD_FONT,
              shapeKind: el.shapeKind || 'rectangle',
            }))
          : [],
      },
    ]
  }
  return [blankPage()]
}

function toCanvasDoc(pages: AdCanvasPage[]): AdCanvas {
  return { pages }
}

type EditorState = {
  pages: AdCanvasPage[]
  activePageId: string
  selectedId: string | null
  past: AdCanvasPage[]
  future: AdCanvasPage[]
}

type EditorAction =
  | { type: 'LOAD'; pages: AdCanvasPage[] }
  | { type: 'SELECT'; id: string | null }
  | { type: 'COMMIT'; page: AdCanvasPage; selectId?: string | null }
  | { type: 'PATCH_LIVE'; page: AdCanvasPage }
  | { type: 'SWITCH_PAGE'; pageId: string }
  | { type: 'ADD_PAGE' }
  | { type: 'DELETE_PAGE'; pageId: string }
  | { type: 'REORDER_PAGES'; fromIndex: number; toIndex: number }
  | { type: 'UNDO' }
  | { type: 'REDO' }

function activePage(state: EditorState): AdCanvasPage {
  return state.pages.find((p) => p.id === state.activePageId) || state.pages[0]
}

function replaceActive(pages: AdCanvasPage[], activePageId: string, page: AdCanvasPage): AdCanvasPage[] {
  return pages.map((p) => (p.id === activePageId ? page : p))
}

function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'LOAD': {
      const pages = action.pages.length ? action.pages : [blankPage()]
      return {
        pages,
        activePageId: pages[0].id,
        selectedId: null,
        past: [],
        future: [],
      }
    }
    case 'SELECT':
      return { ...state, selectedId: action.id }
    case 'COMMIT': {
      const current = activePage(state)
      return {
        ...state,
        pages: replaceActive(state.pages, state.activePageId, action.page),
        selectedId: action.selectId !== undefined ? action.selectId : state.selectedId,
        past: [...state.past.slice(-39), clonePage(current)],
        future: [],
      }
    }
    case 'PATCH_LIVE':
      return {
        ...state,
        pages: replaceActive(state.pages, state.activePageId, action.page),
      }
    case 'SWITCH_PAGE': {
      if (action.pageId === state.activePageId) return state
      if (!state.pages.some((p) => p.id === action.pageId)) return state
      return {
        ...state,
        activePageId: action.pageId,
        selectedId: null,
        past: [],
        future: [],
      }
    }
    case 'ADD_PAGE': {
      const page = blankPage()
      return {
        pages: [...state.pages, page],
        activePageId: page.id,
        selectedId: null,
        past: [],
        future: [],
      }
    }
    case 'DELETE_PAGE': {
      if (state.pages.length <= 1) return state
      const pages = state.pages.filter((p) => p.id !== action.pageId)
      const activePageId =
        state.activePageId === action.pageId ? pages[0].id : state.activePageId
      return {
        pages,
        activePageId,
        selectedId: null,
        past: [],
        future: [],
      }
    }
    case 'REORDER_PAGES': {
      const { fromIndex, toIndex } = action
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.pages.length ||
        toIndex >= state.pages.length
      ) {
        return state
      }
      const pages = [...state.pages]
      const [moved] = pages.splice(fromIndex, 1)
      pages.splice(toIndex, 0, moved)
      return { ...state, pages }
    }
    case 'UNDO': {
      if (!state.past.length) return state
      const previous = state.past[state.past.length - 1]
      const current = activePage(state)
      return {
        ...state,
        pages: replaceActive(state.pages, state.activePageId, previous),
        past: state.past.slice(0, -1),
        future: [clonePage(current), ...state.future].slice(0, 40),
      }
    }
    case 'REDO': {
      if (!state.future.length) return state
      const [next, ...rest] = state.future
      const current = activePage(state)
      return {
        ...state,
        pages: replaceActive(state.pages, state.activePageId, next),
        past: [...state.past, clonePage(current)],
        future: rest,
      }
    }
    default:
      return state
  }
}

function emptyElement(type: CanvasElement['type']): CanvasElement {
  const base: CanvasElement = {
    id: uid(type),
    type,
    x: 40,
    y: 40,
    w: type === 'text' ? 160 : type === 'video' ? 180 : 80,
    h: type === 'text' ? 28 : type === 'video' ? 100 : 80,
    rotation: 0,
    zIndex: 10,
    text: type === 'button' ? 'Shop now' : type === 'text' ? 'New text' : '',
    fontFamily: DEFAULT_AD_FONT,
    fontSize: type === 'button' ? 13 : 16,
    fontWeight: 700,
    color: '#1A1A1A',
    align: 'left',
    imageUrl: '',
    objectFit: 'cover',
    fill:
      type === 'button'
        ? '#6B3FA0'
        : type === 'shape'
          ? '#0F766E'
          : type === 'video'
            ? '#0F172A'
            : '#FFFFFF',
    borderRadius: type === 'button' ? 10 : type === 'shape' ? 0 : 12,
    shapeKind: 'rectangle' as ShapeKind,
    iconName: 'local_offer',
    link: { type: 'none', value: '' },
  }
  if (type === 'icon') {
    base.w = 24
    base.h = 24
  }
  if (type === 'shape') {
    base.w = 100
    base.h = 80
  }
  return base
}

export function HomeMainBannerEditorPage() {
  const navigate = useNavigate()
  const [ad, setAd] = useState<Advertisement | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [autoSlide, setAutoSlide] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [state, dispatch] = useReducer(editorReducer, {
    pages: [blankPage()],
    activePageId: '',
    selectedId: null,
    past: [],
    future: [],
  })

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [banner, productList, categoryList] = await Promise.all([
          fetchHomeMainBanner(),
          fetchActiveProducts({ limit: 200 }),
          fetchCategories(),
        ])
        if (!alive) return
        setAd(banner.data)
        setAutoSlide(banner.data.slideMode === 'auto')
        setProducts(productList.data.items)
        setCategories(categoryList.data.items)
        const loadedPages = normalizePages(
          banner.data.canvas,
          banner.data.stageBackgroundColor || '#E8DEF8',
        )
        persistedMediaRef.current = collectMediaUrls(loadedPages)
        dispatch({ type: 'LOAD', pages: loadedPages })
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Failed to load banner')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const page = useMemo(() => activePage(state), [state])
  const pageRef = useRef(page)
  pageRef.current = page
  const selectedIdRef = useRef(state.selectedId)
  selectedIdRef.current = state.selectedId
  const clipboardRef = useRef<CanvasElement | null>(null)
  const persistedMediaRef = useRef<Set<string>>(new Set())
  const cardRailRef = useRef<HTMLDivElement>(null)
  const [draggingPageId, setDraggingPageId] = useState<string | null>(null)
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null)
  const [pendingDeletePageId, setPendingDeletePageId] = useState<string | null>(null)
  const [deletingPage, setDeletingPage] = useState(false)
  const dragPageIndexRef = useRef<number | null>(null)
  const dropTargetIndexRef = useRef<number | null>(null)
  const canvasDropPositionRef = useRef<{ x: number; y: number } | undefined>(undefined)
  const { processFiles: processCanvasDrop, metadataDialog: canvasDropMetadataDialog } = useAdminImageIntake({
    onFiles: (files) => handleCanvasDrop(Array.from(files)[0], canvasDropPositionRef.current),
  })

  function setCardDropTarget(index: number | null) {
    dropTargetIndexRef.current = index
    setDropTargetIndex(index)
  }

  function clearCardDrag() {
    setDraggingPageId(null)
    setCardDropTarget(null)
    dragPageIndexRef.current = null
  }

  useEffect(() => {
    const rail = cardRailRef.current
    if (!rail) return
    const active = rail.querySelector<HTMLElement>('.canvas-card-thumb.active')
    active?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
  }, [state.activePageId, state.pages.length])

  const selected = useMemo(
    () => page.elements.find((el) => el.id === state.selectedId) || null,
    [page.elements, state.selectedId],
  )
  const fontBaselineRef = useRef(DEFAULT_AD_FONT)

  useEffect(() => {
    if (selected && (selected.type === 'text' || selected.type === 'button')) {
      fontBaselineRef.current = selected.fontFamily || DEFAULT_AD_FONT
    }
  }, [selected?.id])

  function previewSelectedFont(next: string | null) {
    if (!selected || (selected.type !== 'text' && selected.type !== 'button')) return
    const fontFamily = next ?? fontBaselineRef.current
    dispatch({
      type: 'PATCH_LIVE',
      page: {
        ...page,
        elements: page.elements.map((el) =>
          el.id === selected.id ? { ...el, fontFamily } : el,
        ),
      },
    })
  }

  const sortedLayers = useMemo(
    () => [...page.elements].sort((a, b) => b.zIndex - a.zIndex),
    [page.elements],
  )

  const pendingDeleteCard = useMemo(() => {
    if (!pendingDeletePageId) return null
    const index = state.pages.findIndex((p) => p.id === pendingDeletePageId)
    if (index < 0) return null
    const target = state.pages[index]
    const remaining = state.pages.filter((p) => p.id !== pendingDeletePageId)
    const stillUsed = collectMediaUrls(remaining)
    const orphans = [...collectPageMediaUrls(target)].filter((url) => !stillUsed.has(url))
    return {
      index,
      label: `Card ${index + 1}`,
      counts: mediaCounts(orphans),
    }
  }, [pendingDeletePageId, state.pages])

  const commit = useCallback((nextPage: AdCanvasPage, selectId?: string | null) => {
    dispatch({ type: 'COMMIT', page: nextPage, selectId })
  }, [])

  const copySelected = useCallback(() => {
    const current = pageRef.current
    const id = selectedIdRef.current
    const el = current.elements.find((item) => item.id === id)
    if (!el) return false
    clipboardRef.current = JSON.parse(JSON.stringify(el)) as CanvasElement
    return true
  }, [])

  const pasteClipboard = useCallback(() => {
    const source = clipboardRef.current
    if (!source) return false
    const current = pageRef.current
    const maxZ = current.elements.reduce((m, item) => Math.max(m, item.zIndex), 0)
    const clone: CanvasElement = {
      ...(JSON.parse(JSON.stringify(source)) as CanvasElement),
      id: uid(source.type),
      x: Math.round(Math.min(BOARD_W - source.w, Math.max(0, source.x + 16))),
      y: Math.round(Math.min(BOARD_H - source.h, Math.max(0, source.y + 16))),
      zIndex: maxZ + 1,
    }
    clipboardRef.current = { ...source, x: clone.x, y: clone.y }
    commit({ ...current, elements: [...current.elements, clone] }, clone.id)
    return true
  }, [commit])

  // Cloudinary cleanup happens on save so undo can always bring media back.
  const deleteSelected = useCallback(() => {
    const current = pageRef.current
    const id = selectedIdRef.current
    const el = current.elements.find((item) => item.id === id)
    if (!el) return false
    commit(
      {
        ...current,
        elements: current.elements.filter((item) => item.id !== el.id),
      },
      null,
    )
    return true
  }, [commit])

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      )
    }

    function onKeyDown(e: KeyboardEvent) {
      if (isTypingTarget(e.target)) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault()
        dispatch({ type: 'UNDO' })
        return
      }
      if ((mod && key === 'y') || (mod && key === 'z' && e.shiftKey)) {
        e.preventDefault()
        dispatch({ type: 'REDO' })
        return
      }
      if (mod && key === 'c') {
        if (copySelected()) e.preventDefault()
        return
      }
      if (mod && key === 'v') {
        if (pasteClipboard()) e.preventDefault()
        return
      }
      if (mod && key === 'd') {
        if (copySelected() && pasteClipboard()) e.preventDefault()
        return
      }

      // Delete / Backspace / Shift+Delete
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (deleteSelected()) e.preventDefault()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [copySelected, pasteClipboard, deleteSelected])

  function addElement(type: CanvasElement['type']) {
    const el = emptyElement(type)
    const maxZ = page.elements.reduce((m, item) => Math.max(m, item.zIndex), 0)
    el.zIndex = maxZ + 1
    commit({ ...page, elements: [...page.elements, el] }, el.id)
  }

  function updateSelected(patch: Partial<CanvasElement>) {
    if (!selected) return
    commit({
      ...page,
      elements: page.elements.map((el) => (el.id === selected.id ? { ...el, ...patch } : el)),
    })
  }

  function requestDeletePage(pageId: string) {
    if (state.pages.length <= 1) return
    setPendingDeletePageId(pageId)
  }

  async function confirmDeletePage() {
    const pageId = pendingDeletePageId
    if (!pageId || state.pages.length <= 1) {
      setPendingDeletePageId(null)
      return
    }

    const target = state.pages.find((p) => p.id === pageId)
    if (!target) {
      setPendingDeletePageId(null)
      return
    }

    const remaining = state.pages.filter((p) => p.id !== pageId)
    const stillUsed = collectMediaUrls(remaining)
    const orphans = [...collectPageMediaUrls(target)].filter((url) => !stillUsed.has(url))

    setDeletingPage(true)
    try {
      dispatch({ type: 'DELETE_PAGE', pageId })
      setPendingDeletePageId(null)

      if (orphans.length) {
        await Promise.all(orphans.map((url) => destroyMediaUrl(url)))
        for (const url of orphans) persistedMediaRef.current.delete(url)
      }

      const counts = mediaCounts(orphans)
      if (counts.total > 0) {
        const parts: string[] = []
        if (counts.images) parts.push(`${counts.images} image${counts.images === 1 ? '' : 's'}`)
        if (counts.videos) parts.push(`${counts.videos} video${counts.videos === 1 ? '' : 's'}`)
        showToast(`Card deleted · removed ${parts.join(' & ')} from Cloudinary`)
      } else {
        showToast('Card deleted')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete card media'
      setError(message)
      showToast(message, 'error')
    } finally {
      setDeletingPage(false)
    }
  }

  function reorderPages(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) return
    dispatch({ type: 'REORDER_PAGES', fromIndex, toIndex })
  }

  async function handleBgImage(file?: File | null) {
    if (!file) return
    const preview = URL.createObjectURL(file)
    const current = pageRef.current
    commit({
      ...current,
      background: { type: 'image', color: current.background.color, imageUrl: preview },
    })
    try {
      const result = await uploadImage(file, 'ads/banner')
      const latest = pageRef.current
      commit({
        ...latest,
        background: { type: 'image', color: latest.background.color, imageUrl: result.data.url },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      URL.revokeObjectURL(preview)
    }
  }

  async function handleElementImage(file?: File | null) {
    if (!file || !selected) return
    if (!isImageFile(file)) {
      setError('Select an image file')
      return
    }
    const targetId = selected.id
    const asImage = selected.type === 'icon' || selected.type === 'video' ? 'image' : selected.type
    const preview = URL.createObjectURL(file)
    const current = pageRef.current
    commit({
      ...current,
      elements: current.elements.map((el) =>
        el.id === targetId ? { ...el, imageUrl: preview, type: asImage } : el,
      ),
    })
    try {
      const result = await uploadImage(file, 'ads/banner')
      const latest = pageRef.current
      commit({
        ...latest,
        elements: latest.elements.map((el) =>
          el.id === targetId ? { ...el, imageUrl: result.data.url, type: asImage } : el,
        ),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      URL.revokeObjectURL(preview)
    }
  }

  async function handleElementVideo(file?: File | null) {
    if (!file || !selected) return
    if (!isVideoFile(file)) {
      setError('Select a video file (MP4 or WebM)')
      showToast('Select a video file (MP4 or WebM)', 'error')
      return
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError('Video is too large. Maximum size is 40MB')
      showToast('Video is too large. Maximum size is 40MB', 'error')
      return
    }
    const targetId = selected.id
    const preview = URL.createObjectURL(file)
    const current = pageRef.current
    commit({
      ...current,
      elements: current.elements.map((el) =>
        el.id === targetId
          ? { ...el, imageUrl: preview, type: 'video', fill: el.fill || '#0F172A' }
          : el,
      ),
    })
    try {
      const result = await uploadVideo(file, 'ads/banner')
      const latest = pageRef.current
      commit({
        ...latest,
        elements: latest.elements.map((el) =>
          el.id === targetId ? { ...el, imageUrl: result.data.url, type: 'video' } : el,
        ),
      })
      showToast('Video uploaded')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Video upload failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      URL.revokeObjectURL(preview)
    }
  }

  async function handleCanvasDrop(file?: File, at?: { x: number; y: number }) {
    if (!file) return
    const isVideo = isVideoFile(file)
    if (isVideo) {
      if (file.size > MAX_VIDEO_BYTES) {
        setError('Video is too large. Maximum size is 40MB')
        showToast('Video is too large. Maximum size is 40MB', 'error')
        return
      }
    } else if (!isImageFile(file)) {
      return
    }

    const preview = URL.createObjectURL(file)
    const el = emptyElement(isVideo ? 'video' : 'image')
    el.x = Math.max(0, Math.min(BOARD_W - el.w, at?.x ?? 40))
    el.y = Math.max(0, Math.min(BOARD_H - el.h, at?.y ?? 40))
    el.imageUrl = preview
    const maxZ = pageRef.current.elements.reduce((maximum, item) => Math.max(maximum, item.zIndex), 0)
    el.zIndex = maxZ + 1
    commit({ ...pageRef.current, elements: [...pageRef.current.elements, el] }, el.id)
    try {
      const result = isVideo ? await uploadVideo(file, 'ads/banner') : await uploadImage(file, 'ads/banner')
      const latest = pageRef.current
      commit({
        ...latest,
        elements: latest.elements.map((item) => item.id === el.id ? { ...item, imageUrl: result.data.url } : item),
      })
      if (isVideo) showToast('Video uploaded')
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Upload failed'
      setError(message)
      showToast(message, 'error')
    } finally {
      URL.revokeObjectURL(preview)
    }
  }

  async function persist(publish = false) {
    if (!ad) return
    setSaving(true)
    setError('')
    try {
      const slideMode = autoSlide ? 'auto' : 'manual'
      const payload: Parameters<typeof updateAd>[1] = {
        canvas: toCanvasDoc(state.pages),
        slideMode,
        intervalMs: ad.intervalMs || 3500,
        // Keep legacy field synced to active card for older clients
        stageBackgroundColor: page.stageBackgroundColor || '#E8DEF8',
      }
      if (!publish) payload.status = 'draft'
      const result = await updateAd(ad.id, payload)
      setAd(result.data)
      setAutoSlide(result.data.slideMode === 'auto')
      if (publish) {
        const published = await publishAd(ad.id)
        setAd(published.data)
        showToast('Main banner published to the app', 'success')
      } else {
        showToast('Draft saved · marked unpublished', 'success')
      }

      // Only now are removed uploads safe to drop from Cloudinary.
      const stillUsed = collectMediaUrls(state.pages)
      const stale = [...persistedMediaRef.current].filter((url) => !stillUsed.has(url))
      persistedMediaRef.current = stillUsed
      await Promise.all(stale.map((url) => destroyMediaUrl(url)))
    } catch (err) {
      setError(err instanceof Error ? err.message : publish ? 'Publish failed' : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function handleAutoSlideToggle() {
    const next = !autoSlide
    setAutoSlide(next)
    if (!ad) return
    try {
      const result = await updateAd(ad.id, { slideMode: next ? 'auto' : 'manual' })
      setAd(result.data)
    } catch (err) {
      setAutoSlide(!next)
      setError(err instanceof Error ? err.message : 'Failed to update slide mode')
    }
  }

  if (loading) {
    return (
      <div className="empty-state panel">
        <p>Loading banner editor…</p>
      </div>
    )
  }

  return (
    <div className="canvas-editor-shell">
      <div className="canvas-toolbar">
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/advertisements')}>
          <ArrowLeft size={16} /> Back
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => addElement('text')}>
          <Type size={16} /> Text
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => addElement('image')}>
          <ImagePlus size={16} /> Image
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => addElement('video')}>
          <Video size={16} /> Video
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => addElement('button')}>
          Button
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => addElement('shape')}>
          <Square size={16} /> Shape
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => addElement('icon')}>
          <Tag size={16} /> Icon
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          title="Undo (Ctrl+Z)"
          disabled={!state.past.length}
          onClick={() => dispatch({ type: 'UNDO' })}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          title="Redo (Ctrl+Y)"
          disabled={!state.future.length}
          onClick={() => dispatch({ type: 'REDO' })}
        >
          <Redo2 size={16} />
        </button>

        <div className="canvas-auto-toggle" title="On: auto + finger slide · Off: finger only">
          <span className="canvas-auto-toggle-label">Auto slide</span>
          <button
            type="button"
            className={`toggle-switch ${autoSlide ? 'on' : ''}`}
            onClick={handleAutoSlideToggle}
            aria-pressed={autoSlide}
          >
            <span className="toggle-knob" />
            <span className="toggle-label">{autoSlide ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="spacer" />
        <span className={`badge ${ad?.status === 'published' ? 'success' : 'warning'}`}>
          {ad?.status === 'published' ? 'published' : 'unpublished'}
        </span>
        <button type="button" className="btn btn-ghost" onClick={() => persist(false)} disabled={saving}>
          <Save size={16} /> Save draft
        </button>
        <button type="button" className="btn btn-primary" onClick={() => persist(true)} disabled={saving}>
          Publish
        </button>
      </div>

      {error ? <p className="form-error" style={{ margin: '8px 14px 0' }}>{error}</p> : null}

      <div className="canvas-workspace">
        <aside className="canvas-panel">
          <h4>Layers</h4>
          {sortedLayers.map((el) => (
            <button
              key={el.id}
              type="button"
              className={`layer-item ${state.selectedId === el.id ? 'active' : ''}`}
              onClick={() => {
                const maxZ = page.elements.reduce((m, item) => Math.max(m, item.zIndex), 0)
                if (el.zIndex >= maxZ) {
                  dispatch({ type: 'SELECT', id: el.id })
                  return
                }
                commit(
                  {
                    ...page,
                    elements: page.elements.map((item) =>
                      item.id === el.id ? { ...item, zIndex: maxZ + 1 } : item,
                    ),
                  },
                  el.id,
                )
              }}
            >
              <span>
                {el.type}
                {el.text ? ` · ${el.text}` : ''}
              </span>
            </button>
          ))}
          {!sortedLayers.length ? <p className="muted-note">No layers yet</p> : null}
        </aside>

        <div
          className="canvas-stage"
          style={
            {
              ['--canvas-stage-color' as string]: page.stageBackgroundColor || '#E8DEF8',
              ['--canvas-stage-color-2' as string]:
                page.stageBackgroundType === 'gradient'
                  ? page.stageBackgroundColor2 || page.stageBackgroundColor || '#C4B5E8'
                  : page.stageBackgroundColor || '#E8DEF8',
              ['--canvas-stage-mode' as string]: page.stageBackgroundType || 'solid',
            } as React.CSSProperties
          }
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) dispatch({ type: 'SELECT', id: null })
          }}
        >
          <Artboard
            page={page}
            selectedId={state.selectedId}
            onSelect={(id) => dispatch({ type: 'SELECT', id })}
            onLiveChange={(next) => dispatch({ type: 'PATCH_LIVE', page: next })}
            onCommit={(next) => commit(next)}
            onDropMedia={(file, at) => {
              canvasDropPositionRef.current = at
              void processCanvasDrop([file])
            }}
          />
        </div>

        <aside className="canvas-panel right">
          <h4>Inspector</h4>
          <div className="field">
            <span>Screen background (behind this card)</span>
            <AdminSelect
              aria-label="Screen background type"
              value={page.stageBackgroundType || 'solid'}
              onChange={(next) =>
                commit({
                  ...page,
                  stageBackgroundType: next as 'solid' | 'gradient',
                })
              }
              options={[
                { value: 'solid', label: 'Solid color' },
                { value: 'gradient', label: 'Gradient' },
              ]}
            />
          </div>
          <label className="field">
            <span>{page.stageBackgroundType === 'gradient' ? 'Gradient start' : 'Background color'}</span>
            <input
              type="color"
              value={page.stageBackgroundColor || '#E8DEF8'}
              onChange={(e) =>
                commit({
                  ...page,
                  stageBackgroundColor: e.target.value,
                })
              }
            />
          </label>
          {page.stageBackgroundType === 'gradient' ? (
            <label className="field">
              <span>Gradient end</span>
              <input
                type="color"
                value={page.stageBackgroundColor2 || '#C4B5E8'}
                onChange={(e) =>
                  commit({
                    ...page,
                    stageBackgroundColor2: e.target.value,
                  })
                }
              />
            </label>
          ) : null}
          <p className="muted-note" style={{ marginTop: -4, marginBottom: 12 }}>
            Each banner card can have its own behind-card color or gradient on the home screen.
          </p>
          <div className="field">
            <span>Card background</span>
            <AdminSelect
              aria-label="Card background"
              value={page.background.type}
              onChange={(next) =>
                commit({
                  ...page,
                  background: {
                    ...page.background,
                    type: next as 'color' | 'image',
                  },
                })
              }
              options={[
                { value: 'color', label: 'Color' },
                { value: 'image', label: 'Image' },
              ]}
            />
          </div>
          {page.background.type === 'color' ? (
            <label className="field">
              <span>Color</span>
              <input
                type="color"
                value={page.background.color || '#E8DEF8'}
                onChange={(e) =>
                  commit({
                    ...page,
                    background: { ...page.background, color: e.target.value },
                  })
                }
              />
            </label>
          ) : (
            <div className="field">
              <span>Background image</span>
              <ImageUploadZone
                variant="panel"
                label="Drop background image"
                onFiles={(files) => handleBgImage(Array.from(files)[0])}
                onExisting={(assets) => {
                  const asset = assets[0]
                  if (!asset) return
                  commit({ ...pageRef.current, background: { ...pageRef.current.background, type: 'image', imageUrl: asset.url } })
                }}
              />
              <small>Home hero · 36:19 · 360 × 190 px canvas</small>
            </div>
          )}

          {selected ? (
            <>
              <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '12px 0' }} />
              <p className="muted-note" style={{ marginBottom: 8 }}>
                Selected: {selected.type}
              </p>
              {(selected.type === 'text' || selected.type === 'button') && (
                <>
                  <label className="field">
                    <span>Text</span>
                    <input value={selected.text} onChange={(e) => updateSelected({ text: e.target.value })} />
                  </label>
                  <label className="field">
                    <span>Font</span>
                    <AdminSelect
                      aria-label="Font"
                      value={selected.fontFamily || DEFAULT_AD_FONT}
                      onChange={(next) => {
                        fontBaselineRef.current = next
                        updateSelected({ fontFamily: next })
                      }}
                      onPreview={previewSelectedFont}
                      getOptionStyle={(opt) => ({ fontFamily: adFontCss(opt.value) })}
                      getTriggerStyle={(opt) =>
                        opt ? { fontFamily: adFontCss(opt.value) } : undefined
                      }
                      options={AD_FONT_OPTIONS.map((font) => ({
                        value: font.value,
                        label: font.label,
                      }))}
                    />
                  </label>
                  <label className="field">
                    <span>Font size</span>
                    <input
                      type="number"
                      min={8}
                      value={selected.fontSize}
                      onChange={(e) => updateSelected({ fontSize: Number(e.target.value) || 14 })}
                    />
                  </label>
                  <label className="field">
                    <span>Font weight</span>
                    <AdminSelect
                      aria-label="Font weight"
                      value={String(selected.fontWeight)}
                      onChange={(next) => updateSelected({ fontWeight: Number(next) })}
                      options={[
                        { value: '400', label: 'Regular' },
                        { value: '600', label: 'Semi-bold' },
                        { value: '700', label: 'Bold' },
                        { value: '800', label: 'Extra-bold' },
                      ]}
                    />
                  </label>
                  <label className="field">
                    <span>Text color</span>
                    <input
                      type="color"
                      value={selected.color}
                      onChange={(e) => updateSelected({ color: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span>Align</span>
                    <AdminSelect
                      aria-label="Align"
                      value={selected.align}
                      onChange={(next) =>
                        updateSelected({ align: next as CanvasElement['align'] })
                      }
                      options={[
                        { value: 'left', label: 'Left' },
                        { value: 'center', label: 'Center' },
                        { value: 'right', label: 'Right' },
                      ]}
                    />
                  </label>
                </>
              )}
              {(selected.type === 'shape' ||
                selected.type === 'button' ||
                selected.type === 'image' ||
                selected.type === 'video') && (
                <label className="field">
                  <span>Fill</span>
                  <input type="color" value={selected.fill} onChange={(e) => updateSelected({ fill: e.target.value })} />
                </label>
              )}
              {selected.type === 'shape' ? (
                <ShapePicker
                  value={selected.shapeKind || 'rectangle'}
                  onChange={(kind) =>
                    updateSelected({
                      shapeKind: kind,
                      borderRadius: kind === 'rounded' ? 16 : kind === 'circle' ? 999 : selected.borderRadius,
                    })
                  }
                />
              ) : null}
              {(selected.type === 'image' ||
                selected.type === 'video' ||
                selected.type === 'button' ||
                selected.shapeKind === 'rounded') && (
                <label className="field">
                  <span>Corner radius</span>
                  <input
                    type="number"
                    min={0}
                    value={selected.borderRadius}
                    onChange={(e) => updateSelected({ borderRadius: Number(e.target.value) || 0 })}
                  />
                </label>
              )}
              {(selected.type === 'image' || selected.type === 'video') && (
                <label className="field">
                  <span>Fit</span>
                  <AdminSelect
                    aria-label="Fit"
                    value={selected.objectFit}
                    onChange={(next) =>
                      updateSelected({
                        objectFit: next as CanvasElement['objectFit'],
                      })
                    }
                    options={[
                      { value: 'cover', label: 'Cover' },
                      { value: 'contain', label: 'Contain' },
                      { value: 'fill', label: 'Fill' },
                    ]}
                  />
                </label>
              )}
              {(selected.type === 'image' || selected.type === 'icon') && (
                <div className="field">
                  <span>Upload image</span>
                  {selected.type === 'image' && selected.imageUrl ? (
                    <ImageThumb
                      url={selected.imageUrl}
                      alt="Element image"
                      deleteRemote={false}
                      onDeleted={() => updateSelected({ imageUrl: '' })}
                    />
                  ) : null}
                  <ImageUploadZone
                    variant="panel"
                    label={selected.imageUrl ? 'Replace image' : 'Drop or pick image'}
                    onFiles={(files) => handleElementImage(Array.from(files)[0])}
                    onExisting={(assets) => {
                      const asset = assets[0]
                      if (asset) updateSelected({ imageUrl: asset.url, type: 'image' })
                    }}
                  />
                </div>
              )}
              {selected.type === 'video' && (
                <div className="field">
                  <span>Video</span>
                  {selected.imageUrl ? (
                    <>
                      <ImageThumb
                        url={selected.imageUrl}
                        kind="video"
                        alt="Banner video"
                        className="thumb-service-banner"
                        deleteRemote={false}
                        onDeleted={() => updateSelected({ imageUrl: '' })}
                      />
                      <p className="muted-note service-field-hint" style={{ marginTop: 8 }}>
                        Autoplays muted in the app · no controls · keep under 15s for smooth playback
                      </p>
                    </>
                  ) : (
                    <ImageUploadZone
                      variant="panel"
                      accept="video"
                      label="Drop or pick video"
                      hint="MP4, WebM · optional · max 40MB"
                      onFiles={(files) => handleElementVideo(Array.from(files)[0])}
                      onExisting={(assets) => {
                        const asset = assets[0]
                        if (asset) updateSelected({ imageUrl: asset.playbackUrl || asset.url, type: 'video' })
                      }}
                    />
                  )}
                </div>
              )}
              {selected.type === 'icon' && (
                <label className="field">
                  <span>Icon color</span>
                  <input
                    type="color"
                    value={selected.color}
                    onChange={(e) => updateSelected({ color: e.target.value })}
                  />
                </label>
              )}
              <label className="field">
                <span>Link type</span>
                <AdminSelect
                  aria-label="Link type"
                  value={selected.link.type}
                  onChange={(next) =>
                    updateSelected({
                      link: { type: next as CanvasElement['link']['type'], value: '' },
                    })
                  }
                  options={[
                    { value: 'none', label: 'None' },
                    { value: 'product', label: 'Product' },
                    { value: 'category', label: 'Category' },
                    { value: 'url', label: 'External URL' },
                    { value: 'route', label: 'App route' },
                  ]}
                />
              </label>
              {selected.link.type === 'product' ? (
                <label className="field">
                  <span>Product</span>
                  <AdminSelect
                    aria-label="Product"
                    value={selected.link.value}
                    onChange={(next) => updateSelected({ link: { ...selected.link, value: next } })}
                    placeholder="Select"
                    options={[
                      { value: '', label: 'Select' },
                      ...products.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                  />
                </label>
              ) : null}
              {selected.link.type === 'category' ? (
                <label className="field">
                  <span>Category</span>
                  <AdminSelect
                    aria-label="Category"
                    value={selected.link.value}
                    onChange={(next) => updateSelected({ link: { ...selected.link, value: next } })}
                    placeholder="Select"
                    options={[
                      { value: '', label: 'Select' },
                      ...categories.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </label>
              ) : null}
              {(selected.link.type === 'url' || selected.link.type === 'route') && (
                <label className="field">
                  <span>{selected.link.type === 'url' ? 'URL' : 'Route'}</span>
                  <input
                    value={selected.link.value}
                    onChange={(e) => updateSelected({ link: { ...selected.link, value: e.target.value } })}
                    placeholder={selected.link.type === 'url' ? 'https://' : '/cart'}
                  />
                </label>
              )}
              <button type="button" className="btn btn-danger-ghost canvas-delete-el" onClick={deleteSelected}>
                Delete element
              </button>
            </>
          ) : (
            <p className="muted-note" style={{ marginTop: 12 }}>
              Select an element on the artboard to edit text, colors, images, and links.
            </p>
          )}
          <p className="muted-note" style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Upload size={14} /> Drag · Canva resize/rotate · click brings forward · outside clips when deselected
          </p>
        </aside>
      </div>

      <div className="canvas-card-strip">
        <div className="canvas-card-strip-head">
          <div>
            <strong>Banner cards</strong>
            <span>Drag to reorder · Click a card to edit · Add new for the next slide</span>
          </div>
          <span className="canvas-card-count">{state.pages.length} card{state.pages.length === 1 ? '' : 's'}</span>
        </div>
        <div className="canvas-card-rail" ref={cardRailRef}>
          {state.pages.map((item, index) => (
            <div
              key={item.id}
              className={[
                'canvas-card-thumb',
                item.id === state.activePageId ? 'active' : '',
                draggingPageId === item.id ? 'is-dragging' : '',
                dropTargetIndex === index && draggingPageId && draggingPageId !== item.id
                  ? 'is-drop-target'
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              draggable={state.pages.length > 1}
              onDragStart={(e) => {
                if (state.pages.length <= 1) return
                dragPageIndexRef.current = index
                setDraggingPageId(item.id)
                setCardDropTarget(index)
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', item.id)
                if (e.currentTarget instanceof HTMLElement) {
                  e.dataTransfer.setDragImage(e.currentTarget, 40, 30)
                }
              }}
              onDragOver={(e) => {
                if (dragPageIndexRef.current == null || state.pages.length <= 1) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                setCardDropTarget(index)
              }}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                const from = dragPageIndexRef.current
                const to = dropTargetIndexRef.current
                clearCardDrag()
                if (from == null || to == null) return
                reorderPages(from, to)
              }}
              onDragEnd={() => {
                clearCardDrag()
              }}
            >
              <span className="canvas-card-drag-handle" title="Drag to reorder" aria-hidden>
                <GripVertical size={14} />
              </span>
              <button
                type="button"
                className="canvas-card-thumb-hit"
                onClick={() => dispatch({ type: 'SWITCH_PAGE', pageId: item.id })}
              >
                <div className="canvas-card-thumb-preview">
                  <MiniArtboard page={item} />
                </div>
                <span className="canvas-card-thumb-label">Card {index + 1}</span>
              </button>
              {state.pages.length > 1 ? (
                <button
                  type="button"
                  className="canvas-card-thumb-delete"
                  title="Delete card"
                  disabled={deletingPage}
                  onClick={(e) => {
                    e.stopPropagation()
                    requestDeletePage(item.id)
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  onDragStart={(e) => e.preventDefault()}
                >
                  <Trash2 size={14} />
                </button>
              ) : null}
            </div>
          ))}
          <button
            type="button"
            className="canvas-card-add"
            onClick={() => dispatch({ type: 'ADD_PAGE' })}
          >
            <Plus size={20} />
            <span>Add New Card</span>
          </button>
        </div>
      </div>

      {canvasDropMetadataDialog}

      {pendingDeleteCard ? (
        <div
          className="modal-overlay modal-overlay-nested"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-card-title"
        >
          <div
            className="modal-card modal-card-sm confirm-delete-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 id="delete-card-title">Delete {pendingDeleteCard.label}?</h3>
                <p className="muted-note">
                  This removes the card from the banner track. Media used only on this card will also
                  be deleted from Cloudinary.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                disabled={deletingPage}
                onClick={() => setPendingDeletePageId(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              {pendingDeleteCard.counts.total > 0 ? (
                <ul className="confirm-delete-media-list">
                  {pendingDeleteCard.counts.images > 0 ? (
                    <li>
                      {pendingDeleteCard.counts.images} image
                      {pendingDeleteCard.counts.images === 1 ? '' : 's'} will be removed from Cloudinary
                    </li>
                  ) : null}
                  {pendingDeleteCard.counts.videos > 0 ? (
                    <li>
                      {pendingDeleteCard.counts.videos} video
                      {pendingDeleteCard.counts.videos === 1 ? '' : 's'} will be removed from Cloudinary
                    </li>
                  ) : null}
                </ul>
              ) : (
                <p className="muted-note">This card has no uploaded images or videos.</p>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={deletingPage}
                onClick={() => setPendingDeletePageId(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deletingPage}
                onClick={() => void confirmDeletePage()}
              >
                <Trash2 size={16} />
                {deletingPage ? 'Deleting…' : 'Delete card'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function MiniArtboard({ page }: { page: AdCanvasPage }) {
  const bgStyle: React.CSSProperties =
    page.background.type === 'image' && page.background.imageUrl
      ? {
          backgroundImage: `url(${page.background.imageUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : { background: page.background.color || '#E8DEF8' }

  const ordered = [...page.elements].sort((a, b) => a.zIndex - b.zIndex)

  return (
    <div className="canvas-mini-artboard" style={bgStyle}>
      {ordered.map((el) => (
        <div
          key={el.id}
          className="canvas-mini-el"
          style={{
            left: `${(el.x / BOARD_W) * 100}%`,
            top: `${(el.y / BOARD_H) * 100}%`,
            width: `${(el.w / BOARD_W) * 100}%`,
            height: `${(el.h / BOARD_H) * 100}%`,
            borderRadius: el.borderRadius ? Math.max(2, el.borderRadius * 0.35) : undefined,
            background:
              el.type === 'button' ||
              ((el.type === 'image' || el.type === 'video') && !el.imageUrl)
                ? el.fill
                : 'transparent',
            color: el.color,
            fontSize: Math.max(5, el.fontSize * 0.28),
            fontWeight: el.fontWeight,
            fontFamily: adFontCss(el.fontFamily),
          }}
        >
          {el.type === 'shape' ? <ShapeFill kind={el.shapeKind || 'rectangle'} fill={el.fill} /> : null}
          {el.type === 'image' && el.imageUrl ? (
            <img src={el.imageUrl} alt="" draggable={false} />
          ) : null}
          {el.type === 'video' && el.imageUrl ? (
            <video src={el.imageUrl} muted playsInline preload="metadata" />
          ) : null}
          {(el.type === 'text' || el.type === 'button') && el.text ? (
            <span>{el.text}</span>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function Artboard({
  page,
  selectedId,
  onSelect,
  onLiveChange,
  onCommit,
  onDropMedia,
}: {
  page: AdCanvasPage
  selectedId: string | null
  onSelect: (id: string | null) => void
  onLiveChange: (page: AdCanvasPage) => void
  onCommit: (page: AdCanvasPage) => void
  onDropMedia?: (file: File, at?: { x: number; y: number }) => void
}) {
  const livePageRef = useRef(page)
  livePageRef.current = page
  const boardRef = useRef<HTMLDivElement>(null)
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] })
  const [rotateHint, setRotateHint] = useState<{ id: string; deg: number } | null>(null)
  const [editingTextId, setEditingTextId] = useState<string | null>(null)
  const dragRef = useRef<{
    id: string
    mode: 'move' | 'resize' | 'rotate'
    handle?: 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w'
    startX: number
    startY: number
    startAngle?: number
    orig: CanvasElement
    pendingEdit?: boolean
  } | null>(null)
  const interactedRef = useRef(false)
  const textEditRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (editingTextId && editingTextId !== selectedId) {
      setEditingTextId(null)
      onCommit(livePageRef.current)
    }
  }, [selectedId, editingTextId, onCommit])

  useEffect(() => {
    if (editingTextId && textEditRef.current) {
      const node = textEditRef.current
      node.focus()
      const len = node.value.length
      node.setSelectionRange(len, len)
    }
  }, [editingTextId])

  function normalizeDeg(deg: number) {
    return ((Math.round(deg) % 360) + 360) % 360
  }

  const bgStyle: React.CSSProperties =
    page.background.type === 'image' && page.background.imageUrl
      ? {
          backgroundImage: `url(${page.background.imageUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : { background: page.background.color || '#E8DEF8' }

  function snapAxis(value: number, size: number, targets: number[]) {
    const SNAP = 6
    let best = value
    let bestDist = SNAP + 1
    let guide: number | null = null
    for (const t of targets) {
      const checks: { pos: number; dist: number; guide: number }[] = [
        { pos: t, dist: Math.abs(value - t), guide: t },
        { pos: t - size / 2, dist: Math.abs(value + size / 2 - t), guide: t },
        { pos: t - size, dist: Math.abs(value + size - t), guide: t },
      ]
      for (const c of checks) {
        if (c.dist <= SNAP && c.dist < bestDist) {
          bestDist = c.dist
          best = c.pos
          guide = c.guide
        }
      }
    }
    return { value: best, guide }
  }

  function snapMove(el: CanvasElement, x: number, y: number, others: CanvasElement[]) {
    const vTargets = [0, BOARD_W / 2, BOARD_W]
    const hTargets = [0, BOARD_H / 2, BOARD_H]
    for (const other of others) {
      if (other.id === el.id) continue
      vTargets.push(other.x, other.x + other.w / 2, other.x + other.w)
      hTargets.push(other.y, other.y + other.h / 2, other.y + other.h)
    }

    const sx = snapAxis(x, el.w, vTargets)
    const sy = snapAxis(y, el.h, hTargets)

    return {
      x: Math.round(Math.min(BOARD_W - 8, Math.max(-el.w + 8, sx.value))),
      y: Math.round(Math.min(BOARD_H - 8, Math.max(-el.h + 8, sy.value))),
      vGuides: sx.guide != null ? [sx.guide] : [],
      hGuides: sy.guide != null ? [sy.guide] : [],
    }
  }

  function bringToFront(el: CanvasElement): CanvasElement {
    const maxZ = livePageRef.current.elements.reduce((m, item) => Math.max(m, item.zIndex), 0)
    if (el.zIndex >= maxZ) return el
    const nextEl = { ...el, zIndex: maxZ + 1 }
    const next = {
      ...livePageRef.current,
      elements: livePageRef.current.elements.map((item) => (item.id === el.id ? nextEl : item)),
    }
    livePageRef.current = next
    onLiveChange(next)
    return nextEl
  }

  function boardPoint(clientX: number, clientY: number) {
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect) return { x: clientX, y: clientY }
    return { x: clientX - rect.left, y: clientY - rect.top }
  }

  function patchText(id: string, text: string) {
    const next = {
      ...livePageRef.current,
      elements: livePageRef.current.elements.map((item) =>
        item.id === id ? { ...item, text } : item,
      ),
    }
    livePageRef.current = next
    onLiveChange(next)
  }

  function finishTextEdit(commit = true) {
    if (!editingTextId) return
    setEditingTextId(null)
    if (commit) onCommit(livePageRef.current)
  }

  function onPointerDown(
    e: React.PointerEvent,
    el: CanvasElement,
    mode: 'move' | 'resize' | 'rotate',
    handle?: 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w',
  ) {
    e.stopPropagation()
    e.preventDefault()
    interactedRef.current = true

    if (editingTextId && editingTextId !== el.id) {
      finishTextEdit(true)
    }

    const alreadySelected = selectedId === el.id
    const isTextLike = el.type === 'text' || el.type === 'button'

    if (mode === 'move' && editingTextId === el.id) {
      return
    }

    const front = mode === 'move' ? bringToFront(el) : el
    onSelect(front.id)

    // Second click on selected text/button → prepare inline edit (if not dragged)
    if (mode === 'move' && alreadySelected && isTextLike && editingTextId !== el.id) {
      dragRef.current = {
        id: front.id,
        mode: 'move',
        startX: e.clientX,
        startY: e.clientY,
        orig: { ...front },
        pendingEdit: true,
      }
      boardRef.current?.setPointerCapture(e.pointerId)
      return
    }

    if (mode === 'resize' || mode === 'rotate') {
      setEditingTextId(null)
    }

    boardRef.current?.setPointerCapture(e.pointerId)

    let startAngle: number | undefined
    if (mode === 'rotate') {
      const pt = boardPoint(e.clientX, e.clientY)
      const cx = front.x + front.w / 2
      const cy = front.y + front.h / 2
      startAngle = (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI
    }

    dragRef.current = {
      id: front.id,
      mode,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startAngle,
      orig: { ...front },
    }
    if (mode === 'rotate') {
      setRotateHint({ id: front.id, deg: normalizeDeg(front.rotation) })
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const drag = dragRef.current
    if (!drag) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY

    if (drag.pendingEdit) {
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        drag.pendingEdit = false
      } else {
        return
      }
    }

    let nextGuides = { v: [] as number[], h: [] as number[] }
    const nextElements = livePageRef.current.elements.map((el) => {
      if (el.id !== drag.id) return el
      if (drag.mode === 'move') {
        const snapped = snapMove(el, drag.orig.x + dx, drag.orig.y + dy, livePageRef.current.elements)
        nextGuides = { v: snapped.vGuides, h: snapped.hGuides }
        return { ...el, x: snapped.x, y: snapped.y }
      }

      if (drag.mode === 'rotate') {
        const pt = boardPoint(e.clientX, e.clientY)
        const cx = drag.orig.x + drag.orig.w / 2
        const cy = drag.orig.y + drag.orig.h / 2
        const angle = (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI
        const delta = angle - (drag.startAngle ?? 0)
        let rotation = Math.round(drag.orig.rotation + delta)
        // Snap to 15° while holding Shift
        if (e.shiftKey) rotation = Math.round(rotation / 15) * 15
        setRotateHint({ id: el.id, deg: normalizeDeg(rotation) })
        return { ...el, rotation }
      }

      const MIN_W = 20
      const MIN_H = 16
      const o = drag.orig
      const handle = drag.handle || 'se'
      let x = o.x
      let y = o.y
      let w = o.w
      let h = o.h

      if (handle.includes('e')) w = Math.max(MIN_W, o.w + dx)
      if (handle.includes('s')) h = Math.max(MIN_H, o.h + dy)
      if (handle.includes('w')) {
        w = Math.max(MIN_W, o.w - dx)
        x = o.x + (o.w - w)
      }
      if (handle.includes('n')) {
        h = Math.max(MIN_H, o.h - dy)
        y = o.y + (o.h - h)
      }

      let fontSize = el.fontSize
      if ((el.type === 'text' || el.type === 'button') && handle !== 'e' && handle !== 'w') {
        const scaleW = w / Math.max(1, o.w)
        const scaleH = h / Math.max(1, o.h)
        const scale = handle === 'n' || handle === 's' ? scaleH : Math.sqrt(scaleW * scaleH)
        fontSize = Math.max(8, Math.round(o.fontSize * scale))
      }

      return {
        ...el,
        x: Math.round(x),
        y: Math.round(y),
        w: Math.round(w),
        h: Math.round(h),
        fontSize,
      }
    })
    setGuides(nextGuides)
    const next = { ...livePageRef.current, elements: nextElements }
    livePageRef.current = next
    onLiveChange(next)
  }

  function onPointerUp(e: React.PointerEvent) {
    const drag = dragRef.current
    if (!drag) return
    const pendingEdit = drag.pendingEdit
    const editId = drag.id
    dragRef.current = null
    setGuides({ v: [], h: [] })
    setRotateHint(null)
    try {
      boardRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      // already released
    }

    if (pendingEdit) {
      setEditingTextId(editId)
      window.setTimeout(() => {
        interactedRef.current = false
      }, 0)
      return
    }

    onCommit(livePageRef.current)
    window.setTimeout(() => {
      interactedRef.current = false
    }, 0)
  }

  const ordered = [...page.elements].sort((a, b) => a.zIndex - b.zIndex)
  const handles = [
    { key: 'nw' as const, className: 'resize-handle canva-corner canva-nw', cursor: 'nwse-resize' },
    { key: 'ne' as const, className: 'resize-handle canva-corner canva-ne', cursor: 'nesw-resize' },
    { key: 'sw' as const, className: 'resize-handle canva-corner canva-sw', cursor: 'nesw-resize' },
    { key: 'se' as const, className: 'resize-handle canva-corner canva-se', cursor: 'nwse-resize' },
    { key: 'n' as const, className: 'resize-handle canva-edge canva-n', cursor: 'ns-resize' },
    { key: 's' as const, className: 'resize-handle canva-edge canva-s', cursor: 'ns-resize' },
    { key: 'e' as const, className: 'resize-handle canva-edge canva-e', cursor: 'ew-resize' },
    { key: 'w' as const, className: 'resize-handle canva-edge canva-w', cursor: 'ew-resize' },
  ]

  return (
    <div
      ref={boardRef}
      className={`canvas-artboard ${selectedId ? 'is-editing' : 'is-preview'}`}
      style={bgStyle}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && !interactedRef.current) {
          finishTextEdit(true)
          onSelect(null)
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        const file = Array.from(e.dataTransfer.files).find(
          (f) => isImageFile(f) || isVideoFile(f),
        )
        if (!file || !onDropMedia || !boardRef.current) return
        const rect = boardRef.current.getBoundingClientRect()
        onDropMedia(file, {
          x: Math.round(e.clientX - rect.left - 50),
          y: Math.round(e.clientY - rect.top - 40),
        })
      }}
      onClick={(e) => {
        e.stopPropagation()
      }}
    >
      {guides.v.map((x) => (
        <span key={`v-${x}`} className="canvas-guide canvas-guide-v" style={{ left: x }} />
      ))}
      {guides.h.map((y) => (
        <span key={`h-${y}`} className="canvas-guide canvas-guide-h" style={{ top: y }} />
      ))}
      {ordered.map((el) => {
        const selected = selectedId === el.id
        const isEditingText = editingTextId === el.id
        return (
          <div
            key={el.id}
            className={`canvas-el canvas-el-${el.type} ${selected ? 'selected' : ''} ${isEditingText ? 'is-text-editing' : ''}`}
            style={{
              left: el.x,
              top: el.y,
              width: el.w,
              height: el.h,
              transform: `rotate(${el.rotation}deg)`,
              transformOrigin: 'center center',
              zIndex: el.zIndex,
              color: el.color,
              fontSize: el.fontSize,
              fontWeight: el.fontWeight,
              lineHeight: 1.15,
              fontFamily: adFontCss(el.fontFamily),
            }}
            onPointerDown={(e) => {
              if (isEditingText) {
                e.stopPropagation()
                return
              }
              onPointerDown(e, el, 'move')
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="canvas-el-body"
              style={{
                borderRadius:
                  el.type === 'image' || el.type === 'video' || el.type === 'button'
                    ? el.borderRadius
                    : undefined,
                background:
                  el.type === 'button' ||
                  ((el.type === 'image' || el.type === 'video') && !el.imageUrl)
                    ? el.fill
                    : 'transparent',
                display: 'flex',
                alignItems: isEditingText ? 'stretch' : 'center',
                justifyContent:
                  el.align === 'center' ? 'center' : el.align === 'right' ? 'flex-end' : 'flex-start',
                textAlign: el.align,
                padding: el.type === 'button' ? '0 8px' : 0,
                overflow: el.type === 'image' || el.type === 'video' ? 'hidden' : undefined,
              }}
            >
              {el.type === 'shape' ? (
                <span className="canvas-shape-fill">
                  <ShapeFill kind={el.shapeKind || 'rectangle'} fill={el.fill} />
                </span>
              ) : null}
              {el.type === 'text' || el.type === 'button' ? (
                isEditingText ? (
                  <textarea
                    ref={textEditRef}
                    className="canvas-text-editor"
                    value={el.text}
                    rows={1}
                    spellCheck={false}
                    onChange={(e) => patchText(el.id, e.target.value)}
                    onPointerDown={(e) => e.stopPropagation()}
                    onBlur={() => finishTextEdit(true)}
                    onKeyDown={(e) => {
                      e.stopPropagation()
                      if (e.key === 'Escape') {
                        e.preventDefault()
                        finishTextEdit(true)
                      }
                    }}
                  />
                ) : (
                  el.text
                )
              ) : null}
              {el.type === 'image' && el.imageUrl ? (
                <img
                  src={el.imageUrl}
                  alt=""
                  draggable={false}
                  style={{ width: '100%', height: '100%', objectFit: el.objectFit, pointerEvents: 'none' }}
                />
              ) : null}
              {el.type === 'image' && !el.imageUrl ? (
                <span style={{ margin: 'auto', color: '#98A2B3', fontSize: 22 }}>▭</span>
              ) : null}
              {el.type === 'video' && el.imageUrl ? (
                <video
                  src={el.imageUrl}
                  muted
                  autoPlay
                  loop
                  playsInline
                  preload="auto"
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: el.objectFit,
                    pointerEvents: 'none',
                    display: 'block',
                  }}
                />
              ) : null}
              {el.type === 'video' && !el.imageUrl ? (
                <span
                  style={{
                    margin: 'auto',
                    color: '#98A2B3',
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: 0.2,
                  }}
                >
                  Drop video
                </span>
              ) : null}
              {el.type === 'icon' ? (
                <Tag size={Math.min(el.w, el.h) * 0.9} color={el.color} />
              ) : null}
            </div>

            {selected && !isEditingText ? (
              <div className="canva-selection" aria-hidden>
                <span className="canva-frame" />
                {(el.type === 'text' ? handles.filter((h) => h.key !== 'n' && h.key !== 's') : handles).map(
                  (h) => (
                  <span
                    key={h.key}
                    className={h.className}
                    style={{ cursor: h.cursor }}
                    onPointerDown={(e) => onPointerDown(e, el, 'resize', h.key)}
                  />
                  ),
                )}
                <button
                  type="button"
                  className="canva-rotate"
                  title="Rotate"
                  onPointerDown={(e) => onPointerDown(e, el, 'rotate')}
                >
                  <RotateCw size={14} strokeWidth={2.4} />
                </button>
                {rotateHint?.id === el.id ? (
                  <span
                    className="canva-rotate-deg"
                    aria-live="polite"
                    style={{ transform: `translateX(-50%) rotate(${-el.rotation}deg)` }}
                  >
                    {rotateHint.deg}°
                  </span>
                ) : (
                  <span
                    className="canva-rotate-deg is-idle"
                    title="Rotation"
                    style={{ transform: `translateX(-50%) rotate(${-el.rotation}deg)` }}
                  >
                    {normalizeDeg(el.rotation)}°
                  </span>
                )}
              </div>
            ) : null}
            {selected && isEditingText ? (
              <div className="canva-selection canva-selection-edit" aria-hidden>
                <span className="canva-frame" />
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
