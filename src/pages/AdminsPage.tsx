import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, ShieldCheck, UserRound } from 'lucide-react'
import { PasswordField } from '../AdminSession'
import type { Account } from '../adminContext'
import { apiRequest } from '../api/client'
import { Drawer } from '../components/ui/Drawer'
import { showToast } from '../components/Toast'

type Sections = Record<string, [string, Record<string, string>?]>
type Directory = { sections: Sections; accounts: Account[] }
const path = '/admin/accounts'
const prerequisites: Record<string, string> = {
  'security.review': 'security.abuse', 'services.publish': 'services.edit',
  'services.delete': 'services.edit', 'advertisements.delete': 'advertisements.edit',
}

function AdminEditor({ account, sections, close, saved }: {
  account: Account | null; sections: Sections; close: () => void; saved: (account: Account) => void
}) {
  const [email, setEmail] = useState(account?.email || '')
  const [password, setPassword] = useState('')
  const [active, setActive] = useState(account?.active ?? true)
  const [permissions, setPermissions] = useState(account?.permissions || [])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function toggle(key: string, checked: boolean) {
    const next = new Set(permissions)
    if (checked) {
      next.add(key)
      if (prerequisites[key]) next.add(prerequisites[key])
    } else {
      for (const other of next) {
        if (other === key || other.startsWith(key + '.') || prerequisites[other] === key) next.delete(other)
      }
    }
    setPermissions([...next])
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const result = await apiRequest<Account>(account ? path + '/' + account.id : path, {
        method: account ? 'PUT' : 'POST', body: { email, password: password || undefined, permissions, active },
      })
      saved(result)
      showToast(account ? 'Admin updated' : 'Admin created')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save account')
    } finally { setSaving(false) }
  }

  return <Drawer open onClose={() => { if (!saving) close() }} loading={saving}
    title={account ? 'Edit admin' : 'Add admin'} subtitle="Only the main admin can manage accounts."
    className="admin-editor" width={560}
    footer={<div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="drawer-actions">
        <button className="btn btn-ghost" onClick={close} disabled={saving}>Cancel</button>
        <button form="admin-editor" className="btn btn-primary" disabled={saving || !permissions.length}>
          {saving ? 'Saving…' : account ? 'Save changes' : 'Create admin'}
        </button>
      </div>
    </div>}>
    <form id="admin-editor" className="access-form" onSubmit={save}>
      <label className="field">Email address<input type="email" required autoComplete="off" value={email} onChange={e => setEmail(e.target.value)}/></label>
      <PasswordField value={password} change={setPassword} optional={!!account}/>
      {account && <label className="access-option"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)}/>Allow sign-in</label>}
      <div><h3>Section access</h3><small>Select a section to allow viewing. Choose additional actions below it.</small></div>
      <div className="access-groups">
        {Object.entries(sections).map(([section, [label, actions]]) => {
          const checked = permissions.includes(section)
          return <section key={section} className={checked ? 'is-selected' : ''}>
            <label className="access-option"><input type="checkbox" checked={checked} onChange={e => toggle(section, e.target.checked)}/>
              <strong>{label}</strong>
              {checked && !permissions.some(key => key.startsWith(section + '.')) && <small>View only</small>}
            </label>
            {checked && actions && <div className="access-actions">{Object.entries(actions).map(([action, text]) => {
              const key = section + '.' + action
              return <label className="access-option" key={key}>
                <input type="checkbox" checked={permissions.includes(key)} onChange={e => toggle(key, e.target.checked)}/>{text}
              </label>
            })}</div>}
          </section>
        })}
      </div>
    </form>
  </Drawer>
}

export function AdminsPage() {
  const [data, setData] = useState<Directory>()
  const [editing, setEditing] = useState<Account | null>()
  const [error, setError] = useState('')
  useEffect(() => {
    apiRequest<Directory>(path).then(setData).catch(err => setError(err.message))
  }, [])
  if (!data) return <div className="panel">{error || 'Loading admins…'}</div>
  return <section className="panel admin-directory">
    <div className="panel-header">
      <h2>Admin accounts ({data.accounts.length})</h2>
      <button className="btn btn-primary" onClick={() => setEditing(null)}><Plus size={16}/> Add admin</button>
    </div>
    {data.accounts.map(account => <article key={account.id}>
      {account.main ? <ShieldCheck size={22}/> : <UserRound size={22}/>}
      <div><strong>{account.email}</strong>
        <p>{account.main ? 'Main admin · All sections and settings' :
          account.permissions.filter(key => !key.includes('.')).map(key => data.sections[key]?.[0]).join(' · ')}</p>
      </div>
      <span className={'badge ' + (account.active ? 'success' : 'danger')}>{account.active ? 'Active' : 'Disabled'}</span>
      {!account.main && <button className="btn btn-ghost" onClick={() => setEditing(account)}><Pencil size={15}/> Edit access</button>}
    </article>)}
    {editing !== undefined && <AdminEditor account={editing} sections={data.sections} close={() => setEditing(undefined)}
      saved={account => {
        const accounts = editing ? data.accounts.map(row => row.id === account.id ? account : row) : [...data.accounts, account]
        setData({ ...data, accounts })
        setEditing(undefined)
      }}/>}
  </section>
}
