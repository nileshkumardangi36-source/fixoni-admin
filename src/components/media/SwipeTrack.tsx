import { useRef, type ComponentPropsWithRef, type PointerEvent } from 'react'
import './swipe-track.css'

// Native touch scrolling keeps vertical page gestures intact. Desktop browsers
// need pointer capture to drag a horizontal scroll container with a mouse.
export function SwipeTrack({ className, ...props }: ComponentPropsWithRef<'div'>) {
  const drag = useRef<{ pointer: number; x: number; left: number } | null>(null)
  const dragged = useRef(false)
  function end(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start || event.pointerId !== start.pointer) return
    drag.current = null
    const el = event.currentTarget
    if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId)
    if (!dragged.current) return
    const centers = Array.from(el.children, child => {
      const rect = child.getBoundingClientRect()
      const center = el.scrollLeft + rect.left - el.getBoundingClientRect().left + (rect.width - el.clientWidth) / 2
      return Math.max(0, Math.min(el.scrollWidth - el.clientWidth, center))
    })
    const dx = start.x - event.clientX
    const projected = el.scrollLeft + (Math.abs(dx) > 32 ? Math.sign(dx) * el.clientWidth * .35 : 0)
    const closest = centers.reduce((a,b) => Math.abs(a - projected) <= Math.abs(b - projected) ? a : b, centers[0] || 0)
    el.classList.remove('swipe-moving')
    el.scrollTo({ left: closest, behavior: 'smooth' })
  }
  return <div {...props} className={'swipe-track ' + (className || '')} tabIndex={0}
    onDragStart={e=>e.preventDefault()}
    onPointerDown={e=>{
      const el = e.currentTarget
      dragged.current = false
      if (e.pointerType === 'touch' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return
      drag.current = { pointer: e.pointerId, x: e.clientX, left: el.scrollLeft }
      el.setPointerCapture(e.pointerId)
    }}
    onPointerMove={e=>{
      const start = drag.current
      if (!start || e.pointerId !== start.pointer) return
      const delta = start.x - e.clientX
      if (!dragged.current && Math.abs(delta) < 4) return
      dragged.current = true
      e.currentTarget.classList.add('swipe-moving')
      e.currentTarget.scrollLeft = start.left + delta
    }}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
    onClickCapture={e=>{if (dragged.current) {e.preventDefault(); e.stopPropagation()}}}
  />
}
