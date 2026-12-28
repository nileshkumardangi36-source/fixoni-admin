import { useState } from 'react'

export type Panels = { left: boolean; right: boolean; focus: boolean }
const layoutKey = 'fixoni.studio.panelLayout.v1'
const bothOpen: Panels = { left: true, right: true, focus: false }

function readStudioPanels(): Panels {
  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey) || '{}')
    if (typeof saved.left === 'boolean' && typeof saved.right === 'boolean' && (saved.left || saved.right)) {
      return { left: saved.left, right: saved.right, focus: saved.focus === true }
    }
  } catch { /* Use the standard layout when preferences are unavailable. */ }
  return bothOpen
}

export function useStudioPanels() {
  const [panels, setPanels] = useState(readStudioPanels)
  function update(layout: Panels) {
    // Closing the last panel manually should allow restoring both in one click.
    const next = layout.left || layout.right ? layout : { ...bothOpen, focus: true }
    setPanels(next)
    try {
      localStorage.setItem(layoutKey, JSON.stringify(next))
    } catch { /* Keep the current layout for this session. */ }
  }
  return [panels, update] as const
}
