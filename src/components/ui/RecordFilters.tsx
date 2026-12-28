import { Search } from 'lucide-react'
import { AdminSelect, type AdminSelectOption } from './AdminSelect'

type Filter = { label: string; options: AdminSelectOption[]; value: string; change: (value: string) => void }
type Props = {
  query: string
  placeholder: string
  setQuery: (value: string) => void
  filters: Filter[]
  from: string
  to: string
  setFrom: (value: string) => void
  setTo: (value: string) => void
}

export function RecordFilters({ query, placeholder, setQuery, filters, from, to, setFrom, setTo }: Props) {
  return <div className="record-filters">
    <label className="field record-search">
      <span>Search</span>
      <div>
        <Search size={17} aria-hidden="true" />
        <input type="search" placeholder={placeholder} title={placeholder} value={query} onChange={e => setQuery(e.target.value)} />
      </div>
    </label>
    {filters.map(({ label, value, change, options }) => (
      <div className="field" key={label}>
        <span>{label}</span>
        <AdminSelect aria-label={label} value={value} onChange={change} options={options} />
      </div>
    ))}
    <label className="field">
      <span>From</span>
      <input type="date" max={to || undefined} value={from} onChange={e => {
        setFrom(e.target.value)
        if (to && e.target.value > to) setTo('')
      }} />
    </label>
    <label className="field">
      <span>To</span>
      <input type="date" min={from || undefined} value={to} onChange={e => {
        setTo(e.target.value)
        if (e.target.value && e.target.value < from) setFrom('')
      }} />
    </label>
  </div>
}
