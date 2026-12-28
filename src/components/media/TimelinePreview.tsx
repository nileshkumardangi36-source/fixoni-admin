import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SwipeTrack } from './SwipeTrack'
import { useMediaVisible } from './useMediaVisible'
import { timelineFrameStyle, type TimelineSlide } from './TimelineEditor'

type Props = { slides: (TimelineSlide & { alt?: string })[]; aspectRatio: number; radius?: number }

export function TimelinePreview({ slides, aspectRatio, radius = 12 }: Props) {
  const [index, select] = useState(0)
  const [held, hold] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const active = Math.min(index, slides.length - 1)
  const current = slides[active]
  const count = slides.length
  const visible = useMediaVisible(track, count > 0)
  const wide = aspectRatio === 3
  function navigate(delta: number) {
    const el = track.current
    if (!el || count < 2) return
    const next = (active + delta + count) % count
    el.scrollTo({ left: el.clientWidth * next, behavior: Math.abs(next - active) === 1 ? 'smooth' : 'instant' })
  }
  useEffect(() => {
    const el = track.current
    if (!el || !current || !visible || held || (count === 1 && current.type === 'image')) return
    const video = el.children[active]?.querySelector('video')
    const image = el.children[active]?.querySelector('img')
    const seconds = current.durationSeconds || 5
    let frame = 0
    let start = 0
    let stopped = false
    let fallback = false
    const reset = () => { if (!stopped) fallback = true }
    if (video) {
      video.play().catch(reset)
    }
    function tick(now: number) {
      if (!start || (image && !image.complete)) start = now
      const progress = video && !fallback && !video.error
        ? video.ended ? 1 : (video.currentTime / video.duration || 0)
        : (now - start) / (seconds * 1000)
      if (bar.current) bar.current.style.transform = 'scaleX(' + Math.min(progress, 1) + ')'
      if (progress >= 1) {
        if (count > 1) { navigate(1); return }
        start = now
        if (video) video.play().catch(reset)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => { stopped = true; cancelAnimationFrame(frame); video?.pause() }
  }, [active, count, current?.url, current?.durationSeconds, visible, held])

  if (!count) return null
  return <div className={'tl-preview' + (wide ? '' : ' tl-service')} style={{ aspectRatio, borderRadius: radius }}
    onPointerDownCapture={()=>hold(true)} onPointerUpCapture={()=>hold(false)} onPointerCancelCapture={()=>hold(false)}
    onLostPointerCapture={()=>hold(false)}>
    <SwipeTrack aria-label="Preview slides" ref={track}
      onScroll={e=>{const el = e.currentTarget; if (el.clientWidth) select(Math.max(0,Math.round(el.scrollLeft / el.clientWidth)))}}>
      {slides.map((slide,i)=><div key={i}>
        {slide.type === 'video' && i === active
          ? <video muted playsInline preload="none" key={slide.url} src={slide.url} poster={slide.posterUrl} style={timelineFrameStyle(slide)}/>
          : <img loading="lazy" alt={slide.alt || ''} src={slide.type==='image' ? slide.url : slide.posterUrl} style={timelineFrameStyle(slide)}/>}
      </div>)}
    </SwipeTrack>
    {!wide && count>1 && <>
      <button type="button" aria-label="Previous slide" style={{left:10}} onClick={()=>navigate(-1)}><ChevronLeft size={17}/></button>
      <button type="button" aria-label="Next slide" style={{right:10}} onClick={()=>navigate(1)}><ChevronRight size={17}/></button>
    </>}
    {(count > 1 || current.type === 'video') && <div className="tl-progress" style={wide?{width:count*18,maxWidth:'calc(100% - 24px)'}:undefined}>
      {slides.map((_,i)=><span key={i}><i ref={i===active ? bar : null} style={{transform:i<active?'scaleX(1)':'scaleX(0)'}}/></span>)}
    </div>}
  </div>
}
