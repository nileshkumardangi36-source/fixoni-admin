import {
  BadgeCheck,
  CircleX,
  Info,
  LoaderCircle,
  TriangleAlert,
} from 'lucide-react'
import { Toaster, resolveValue, type Toast as HotToast } from 'react-hot-toast'
import { ADMIN_TOASTER_ID, type ToastTone } from './Toast'

function toneFor(item: HotToast): ToastTone | 'loading' {
  if (item.type === 'loading') return 'loading'
  if (item.type === 'error' || item.className?.includes('--error')) return 'error'
  if (item.type === 'success' || item.className?.includes('--success')) return 'success'
  if (item.className?.includes('--warning')) return 'warning'
  return 'info'
}

export function ToastHost() {
  return (
    <Toaster
      toasterId={ADMIN_TOASTER_ID}
      position="bottom-right"
      reverseOrder={false}
      gutter={12}
      containerClassName="admin-hot-toast-region"
      containerStyle={{ top: 18, right: 18, bottom: 18, left: 18 }}
      toastOptions={{ duration: 4400, removeDelay: 450 }}
    >
      {(item) => {
        const tone = toneFor(item)
        const Icon = tone === 'success'
          ? BadgeCheck
          : tone === 'error'
            ? CircleX
            : tone === 'warning'
              ? TriangleAlert
              : tone === 'loading'
                ? LoaderCircle
                : Info

        return (
          <div
            className={`admin-hot-toast admin-hot-toast--${tone} ${item.visible ? 'is-visible' : 'is-hidden'}`}
            style={item.style}
            {...item.ariaProps}
          >
            <span className="admin-hot-toast-icon" aria-hidden="true">
              <Icon className={tone === 'loading' ? 'is-spinning' : undefined} size={20} strokeWidth={2.2} />
            </span>
            <span className="admin-hot-toast-copy">
              {resolveValue(item.message, item)}
            </span>
          </div>
        )
      }}
    </Toaster>
  )
}
