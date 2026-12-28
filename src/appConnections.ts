import { useEffect, useState } from 'react'
import { apiRequest } from './api/client'

export type Connections = Record<'customer' | 'technician' | 'delivery_partner', boolean> | null | undefined

export function useAppConnections() {
  const [connections, setConnections] = useState<Connections>()
  useEffect(() => {
    let active = true
    let checking = false
    async function refresh() {
      if (checking) return
      checking = true
      try {
        const result = await apiRequest<Connections>('/admin/accounts/connections', { signal: AbortSignal.timeout(7000) })
        if (active) setConnections(navigator.onLine ? result : null)
      } catch {
        if (active) setConnections(null)
      } finally { checking = false }
    }
    const offline = () => setConnections(null)
    void refresh()
    const timer = window.setInterval(refresh, 10000)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', offline)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', offline)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return connections
}
