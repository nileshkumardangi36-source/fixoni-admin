import { useState } from 'react'

export function PartnerAvatar({ name, url, size = 44 }: { name: string; url?: string; size?: number }) {
  const [failedUrl, setFailedUrl] = useState('')
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'SP'
  return <span className="partner-avatar" style={{ width: size, height: size }} aria-hidden="true">
    {url && failedUrl !== url ? <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} /> : initials}
  </span>
}
