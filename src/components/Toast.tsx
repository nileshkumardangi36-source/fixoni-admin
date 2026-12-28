import toast, {
  type DefaultToastOptions,
  type ToastOptions,
} from 'react-hot-toast'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

type PromiseMessages<T> = {
  loading: string
  success: string | ((value: T) => string)
  error: string | ((error: unknown) => string)
}

export const ADMIN_TOASTER_ID = 'admin'

const toneOptions: Record<ToastTone, ToastOptions> = {
  success: {
    duration: 3600,
    className: 'admin-hot-toast--success',
    ariaProps: { role: 'status', 'aria-live': 'polite' },
  },
  error: {
    duration: 5600,
    className: 'admin-hot-toast--error',
    ariaProps: { role: 'alert', 'aria-live': 'assertive' },
  },
  info: {
    duration: 4400,
    className: 'admin-hot-toast--info',
    ariaProps: { role: 'status', 'aria-live': 'polite' },
  },
  warning: {
    duration: 5200,
    className: 'admin-hot-toast--warning',
    ariaProps: { role: 'alert', 'aria-live': 'assertive' },
  },
}

function optionsFor(tone: ToastTone, options: ToastOptions = {}): ToastOptions {
  return {
    ...toneOptions[tone],
    ...options,
    toasterId: ADMIN_TOASTER_ID,
    className: [toneOptions[tone].className, options.className].filter(Boolean).join(' '),
  }
}

export function showToast(message: string, tone: ToastTone = 'success', options?: ToastOptions) {
  const toastOptions = optionsFor(tone, options)

  if (tone === 'success') return toast.success(message, toastOptions)
  if (tone === 'error') return toast.error(message, toastOptions)
  return toast(message, toastOptions)
}

export function showLoadingToast(message: string, options?: ToastOptions) {
  return toast.loading(message, {
    ...options,
    toasterId: ADMIN_TOASTER_ID,
    className: ['admin-hot-toast--loading', options?.className].filter(Boolean).join(' '),
    ariaProps: { role: 'status', 'aria-live': 'polite' },
  })
}

export function dismissToast(id?: string) {
  toast.dismiss(id, ADMIN_TOASTER_ID)
}

export function showPromiseToast<T>(promise: Promise<T>, messages: PromiseMessages<T>) {
  const options: DefaultToastOptions = {
    toasterId: ADMIN_TOASTER_ID,
    style: { minWidth: '300px' },
    loading: {
      className: 'admin-hot-toast--loading',
      ariaProps: { role: 'status', 'aria-live': 'polite' },
    },
    success: optionsFor('success'),
    error: optionsFor('error'),
  }

  return toast.promise(promise, messages, options)
}
