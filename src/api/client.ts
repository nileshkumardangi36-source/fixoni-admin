export const API_BASE_URL = ((import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  (import.meta.env.PROD ? 'https://api.fixoni.online/api' : 'http://localhost:5000/api')).replace(/\/+$/, '')
export const API_KEY = import.meta.env.PROD ? sessionStorage.getItem('fixoni-access') : (import.meta.env.VITE_API_KEY as string | undefined)?.trim() || ''

export const sessionKey = 'prakash-admin-session'
export function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem(sessionKey)
  return token ? { Authorization: 'Bearer ' + token } : {}
}

type RequestOptions = {
  signal?: AbortSignal
  method?: string
  body?: unknown
  formData?: FormData
  query?: Record<string, string | number | undefined | null>
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = new URL(path.replace(/^\//, ''), API_BASE_URL.endsWith('/') ? API_BASE_URL : `${API_BASE_URL}/`)
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value))
      }
    })
  }
  return url.toString()
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...authHeaders(),
  }

  if (API_KEY) {
    headers['x-api-key'] = API_KEY
  }

  let body: BodyInit | undefined
  if (options.formData) {
    body = options.formData
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  const response = await fetch(buildUrl(path, options.query), {
    method: options.method || 'GET',
    headers,
    signal: options.signal,
    body,
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (payload.code === 'ADMIN_AUTH_REQUIRED' && headers.Authorization === authHeaders().Authorization) {
      window.dispatchEvent(new Event('admin:expired'))
    }
    throw new ApiError(payload?.message || 'Request failed', response.status)
  }

  return payload as T
}
