import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, RefreshCw } from 'lucide-react'
import { apiRequest, sessionKey } from './api/client'

import { SessionContext, type Account } from './adminContext'

export function BrandMark() {
  return <span className="brand-mark" aria-hidden="true">
    <svg width="29" height="29" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 10h20l1.5 16a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2L6 10ZM11 10V8a5 5 0 1 1 10 0v2"/>
      <path d="M13 24v-9h4.2a2.7 2.7 0 1 1 0 5.4H13"/>
    </svg>
  </span>
}

function generatePassword() {
  const groups = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%&*+-=?']
  const chars = groups.join('')
  let value: string
  do {
    value = Array.from(crypto.getRandomValues(new Uint32Array(20)), n => chars[n % chars.length]).join('')
  } while (!groups.every(group => [...value].some(c => group.includes(c))))
  return value
}

export function PasswordField({ value, change, optional = false, login = false }: {
  value: string; change: (value: string) => void; optional?: boolean; login?: boolean
}) {
  const [show, setShow] = useState(false)
  return <div className="field">
    <label htmlFor="admin-password">{optional ? 'New password (optional)' : 'Password'}</label>
    <div className="password-row">
      <input id="admin-password" type={show ? 'text' : 'password'} value={value} required={!optional}
        minLength={login ? undefined : 12} autoComplete={login ? 'current-password' : 'new-password'}
        onChange={e => change(e.target.value)} />
      <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={18}/> : <Eye size={18}/>}
      </button>
      {!login && <button type="button" className="btn btn-ghost" onClick={() => { change(generatePassword()); setShow(true) }}>
        <RefreshCw size={15}/> Generate
      </button>}
    </div>
    {!login && <small>Use at least 12 characters. Save the password before continuing.</small>}
  </div>
}

function SignIn({ setup, done }: { setup: boolean; done: (account: Account) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await apiRequest<{ token: string; account: Account }>('/admin/accounts/' + (setup ? 'setup' : 'login'), {
        method: 'POST', body: { email, password, code: code.trim() },
      })
      sessionStorage.setItem(sessionKey, result.token)
      done(result.account)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally { setBusy(false) }
  }

  return <main className="login-screen">
    <form className="login-card panel" onSubmit={submit}>
      <div className="login-brand"><BrandMark/>Prakash Admin</div>
      <div><h1>{setup ? 'Set up main admin' : 'Sign in'}</h1>
        <p>{setup ? 'Use the one-time code from ADMIN_SETUP_CODE in server/.env to create the first account.' : 'Enter your admin email and password.'}</p>
      </div>
      {setup && <label className="field">Setup code<input required type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /></label>}
      <label className="field">Email address<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <PasswordField value={password} change={setPassword} login={!setup} />
      {error && <div role="alert" className="form-error">{error}</div>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Please wait…' : setup ? 'Create main admin' : 'Sign in'}</button>
    </form>
  </main>
}

export function AdminSession({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null)
  const [state, setState] = useState<'loading' | 'setup' | 'login' | 'offline'>('loading')
  const signedIn = !!account
  const { pathname } = useLocation()

  function clear() {
    sessionStorage.removeItem(sessionKey)
    setAccount(null)
    setState('login')
  }

  useEffect(() => {
    let active = true
    async function check() {
      try {
        if (!sessionStorage.getItem(sessionKey)) {
          const { required } = await apiRequest<{ required: boolean }>('/admin/accounts/setup', { signal: AbortSignal.timeout(8000) })
          if (active) setState(required ? 'setup' : 'login')
          return
        }
        const next = await apiRequest<Account>('/admin/accounts/me', { signal: AbortSignal.timeout(8000) })
        if (active && sessionStorage.getItem(sessionKey)) setAccount(next)
      } catch {
        if (active && !signedIn) setState(current => current === 'loading' ? 'offline' : current)
      }
    }
    window.addEventListener('admin:expired', clear)
    if (!signedIn) void check()
    const timer = signedIn ? window.setInterval(check, 15000) : undefined
    if (signedIn) window.addEventListener('focus', check)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', check)
      window.removeEventListener('admin:expired', clear)
    }
  }, [signedIn])

  if (!account) {
    if (state === 'offline') return <main className="login-screen"><div className="login-card panel" role="alert">
      <h2>Cannot reach the admin server</h2>
      <button className="btn btn-primary" onClick={() => window.location.reload()}>Retry</button>
    </div></main>
    if (state === 'loading') return <main className="login-screen">Checking session…</main>
    return <SignIn setup={state === 'setup'} done={setAccount}/>
  }
  const can = (key: string) => account.main || account.permissions.includes(key)
  const [, section, nested] = pathname.toLowerCase().split('/')
  const key = section || 'dashboard'
  if (!can(key) || (nested && ['services', 'advertisements'].includes(key) && !can(key + '.edit'))) {
    const first = account.permissions.find(p => !p.includes('.'))
    return <Navigate replace to={first === 'dashboard' ? '/' : '/' + first} />
  }
  function logout() {
    void apiRequest('/admin/accounts/logout', { method: 'POST' }).catch(() => {})
    clear()
  }
  return <SessionContext.Provider key={account.id + account.permissions.join(',')} value={{ account, can, logout }}>
    {children}
  </SessionContext.Provider>
}
