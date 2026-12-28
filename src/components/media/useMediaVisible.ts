import { useEffect, useState, type RefObject } from 'react'

// An intersecting preview can still be behind a portal (e.g. Draft preview).
export function useMediaVisible(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!enabled || !element) {
      setVisible(false)
      return
    }
    let intersects = false
    function update() {
      const dialogs = document.querySelectorAll('[aria-modal="true"]')
      const top = dialogs[dialogs.length - 1]
      setVisible(intersects && !document.hidden && (!top || top.contains(element)))
    }
    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1]
      intersects = entry.isIntersecting && entry.intersectionRatio > 0
      update()
    }, { threshold: [0, 0.00001] })
    observer.observe(element)
    const portals = new MutationObserver(update)
    portals.observe(document.body, { childList: true })
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      portals.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [ref, enabled])
  return enabled && visible
}
