import { useEffect, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronUp, Copy, Eye, EyeOff, GripVertical, History, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAdmin } from '../../adminContext'
import { Modal } from '../ui/Modal'
import { CategoriesManageModal } from '../products/CategoriesManageModal'
import { Inspector } from './Inspector'
import { Preview } from './Preview'
import { type Command, type Result, type Section, type Page, type Kind, pages, templates, create, uid, destinations, issues, request, move } from './model'
import './discovery.css'

const homeTemplates:Kind[]=['spotlight','popular','collection','timeline']
const title = (p:Page)=>p[0].toUpperCase()+p.slice(1)+' Studio'
export function DiscoveryStudio(){
  const [state,set]=useState<Result>()
  const [error,report]=useState('')
  const [reload,retry]=useState(0)
  useEffect(()=>{
    let ignore=false
    request().then(v=>{if(!ignore)set(v)}).catch(e=>{if(!ignore)report(e.message)})
    return ()=>{ignore=true}
  },[reload])
  if(!state)return <main className="dc-blank">{error?<><p role="alert">{error}</p><button className="btn btn-ghost" onClick={()=>{report('');retry(reload+1)}}>Retry</button></>:'Loading content studios…'}</main>
  return <Editor initial={state}/>
}

function Editor({initial}:{initial:Result}){
  const {can}=useAdmin()
  const navigate=useNavigate()
  const [state,set]=useState(initial)
  const [draft,edit]=useState(initial.draft)
  const [page,choose]=useState<Page>('home')
  const [id,select]=useState('')
  const [dialog,show]=useState('')
  const [error,report]=useState('')
  const [busy,start]=useState(false)
  const [saving,write]=useState(false)
  const [message,notify]=useState('')
  const rows=draft[page]
  const hasTimeline=rows.some(row=>row.type==='timeline')
  const current=rows.find(s=>s.id===id)||rows[0]
  const records=destinations(draft,state.catalog)
  const dirty=state.draft!==draft
  const close=()=>show('')
  useEffect(()=>{
    if(!dirty)return
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  async function commit(action:Command,version?:number){
    if(action==='publish'){
      for(const p of pages)for(const s of draft[p]){
        if(!s.enabled)continue
        const problem=issues(s,records)[0]
        if(problem){choose(p);select(s.id);report((s.name||templates[s.type][1])+' · '+problem);return}
      }
      if(!window.confirm('Publish this draft across Home, Explore and Shop?'))return
    }
    if(action==='discard'&&!window.confirm('Discard unpublished changes across all three studios and return to the live version?'))return
    if(action==='restore'&&!window.confirm('Replace the shared draft with version '+version+'? The live app will stay unchanged until you publish.'))return
    write(true);report('');close()
    try{
      const next=await request({action,version,draft,revision:state.revision})
      set(next);edit(next.draft)
      notify(({save:'Saved draft',publish:'Published',discard:'Draft reset',restore:'Restored to draft'})[action])
    }catch(e){report(e instanceof Error?e.message:'Could not save. Please retry.')}
    finally{write(false)}
  }
  function update(list:Section[]){
    // Keep the legacy Home order until an editor places a timeline between sections.
    if(page==='home'&&!list.some(row=>row.type==='timeline'))list.sort((a,b)=>homeTemplates.indexOf(a.type)-homeTemplates.indexOf(b.type))
    edit({...draft,[page]:list})
    report('');notify('')
  }
  const patch=(s:Section,v:Partial<Section>)=>update(rows.map(row=>row.id===s.id?{...s,...v}:row))
  const repeat=(t:Kind)=>page==='explore'||t==='collection'||t==='timeline'
  const allowed=(t:Kind)=>page==='explore'?t!=='collection'&&(t!=='hero'||!rows.some(r=>r.type==='hero')):(page==='shop'?t==='spotlight'||t==='timeline':homeTemplates.includes(t))&&(repeat(t)||!rows.some(r=>r.type===t))
  function add(s:Section,index=rows.length){
    const list=[...rows];list.splice(index,0,s);update(list);select(s.id);close()
    requestAnimationFrame(()=>document.getElementById('dc-'+s.id)?.scrollIntoView({block:'nearest'}))
  }
  const choices=(Object.keys(templates) as Kind[]).filter(allowed)
  const preview=<Preview rows={rows} page={page} records={records} selected={dialog?'':current?.id} select={select}/>
  return <main className="dc">
    <header>
      <button title="Back to dashboard" disabled={saving||busy} onClick={()=>{if(!dirty||window.confirm('Leave without saving your latest edits?'))navigate('/')}}><ArrowLeft size={19}/></button>
      <div><h1>{title(page)}</h1><small role="status">{saving?'Saving…':dirty?'Unsaved changes':message||'Shared draft'} · Rev {state.revision}</small></div>
      <nav>{pages.map(p=><button disabled={busy||saving} key={p} onClick={()=>{choose(p);select('')}} aria-pressed={page===p}>{p}</button>)}</nav>
      <div className="dc-actions">
        <button title="Version history" disabled={busy||saving} onClick={()=>show('history')}><History size={17}/>History</button>
        <button disabled={busy||saving} onClick={()=>commit('discard')}><RotateCcw size={15}/>Discard</button>
        <button disabled={busy||saving} onClick={()=>show('preview')}><Eye size={16}/>Preview</button>
        <button disabled={busy||saving} onClick={()=>commit('save')}>Save draft</button>
        <button className="dc-primary" disabled={busy||saving} onClick={()=>commit('publish')}>Publish</button>
      </div>
    </header>
    {error&&<div className="dc-warning" role="alert">{error} <button onClick={()=>report('')}>Dismiss</button></div>}
    <div className="dc-panels" inert={saving}>
      <aside className="dc-structure" inert={busy}>
        <div className="dc-cap">Page structure · {rows.length}</div>
        {rows.map((s,i)=>{
          const Icon=templates[s.type][0]
          const sortable=repeat(s.type)||hasTimeline
          return <article key={s.id} className={current===s?'dc-current':''} draggable={sortable}
            onDragStart={e=>e.dataTransfer.setData('text/plain',s.id)}
            onDragOver={e=>{if(sortable)e.preventDefault()}}
            onDrop={e=>{e.preventDefault();const src=rows.findIndex(r=>r.id===e.dataTransfer.getData('text/plain'));if(sortable&&src>=0)update(move(rows,src,i))}}>
            <button className="dc-name" onClick={()=>{select(s.id);document.getElementById('dc-'+s.id)?.scrollIntoView({block:'nearest',behavior:'smooth'})}}>
              {sortable&&<GripVertical size={15}/>}<Icon size={17}/><span>{s.name||s.title||templates[s.type][1]}</span>
            </button>
            <div>
              <button title={s.enabled?'Hide section':'Show section'} onClick={()=>patch(s,{enabled:!s.enabled})}>{s.enabled?<Eye size={15}/>:<EyeOff size={15}/>}</button>
              {sortable&&<>
                <button title="Move section up" disabled={!i||(!repeat(rows[i-1].type)&&!hasTimeline)} onClick={()=>update(move(rows,i,i-1))}><ChevronUp size={16}/></button>
                <button title="Move section down" disabled={i===rows.length-1} onClick={()=>update(move(rows,i,i+1))}><ChevronDown size={16}/></button>
                <button disabled={s.type==='hero'||!repeat(s.type)} title="Duplicate section" onClick={()=>add({...s,id:uid(),items:s.items.map(item=>({...item,id:uid()})),name:(s.name||s.title)+' copy'},i+1)}><Copy size={14}/></button>
              </>}
              <button disabled={s.type==='hero'} title={s.type==='hero'?'Use visibility to hide this slider':'Delete section'} onClick={()=>{if(window.confirm('Delete this section from the draft?'))update(rows.filter(r=>r.id!==s.id))}}><Trash2 size={14}/></button>
              {s.enabled&&issues(s,records).length>0&&<small className="dc-flag">Review</small>}
            </div>
          </article>
        })}
        {!!choices.length&&<button className="dc-soft" onClick={()=>show('templates')}><Plus size={16}/>Add section</button>}
        <div className="dc-cap">Connected tools</div>
        {page==='home'&&<><a href="/advertisements/home-main-banner" target="_blank" rel="noreferrer">Home banner editor ↗</a><small>Hero · 36:19 · 360 × 190 px canvas</small></>}
        {page==='shop'&&can('products.categories')&&<button className="dc-soft" onClick={()=>show('categories')}>Manage product categories</button>}
        {page==='shop'&&can('products')&&<><a href="/products" target="_blank" rel="noreferrer">Products ↗</a><small>Product images · 1:1 · 1200 × 1200 px</small></>}
        {page!=='shop'&&can('services')&&<a href="/services" target="_blank" rel="noreferrer">Service catalog ↗</a>}
        <a href="/advertisements" target="_blank" rel="noreferrer">Advertisements ↗</a>
        <button className="dc-soft" onClick={async()=>{try{const next=await request();set(v=>({...v,catalog:next.catalog}))}catch{report('Could not refresh catalog.')}}}>Refresh catalog</button>
      </aside>
      <div className="dc-stage" inert={busy}><div className="dc-cap">Live preview · {page} sections</div>{preview}</div>
      <aside className="dc-inspector">
        {current?.type==='hero'&&can('services.edit')&&<a className="dc-soft" href="/services?slider=1" target="_blank" rel="noreferrer">Manage slider and destinations ↗</a>}
        {current?<Inspector key={current.id} s={current} records={records} page={page} patch={v=>patch(current,v)} busy={busy} start={start}/>:<p>Add a section to start editing.</p>}
      </aside>
    </div>
    {dialog==='templates'&&<Modal open onClose={close} title="Add a section" size="lg"><div className="dc-templates">
      {choices.map(t=>{
        const [Icon,label,info]=templates[t]
        return <button key={t} onClick={()=>add(create(t))}><div className={'dc-wire '+t}>{Array.from({length:t==='categories'?8:t==='featured'?2:['text','divider','banner','timeline'].includes(t)?1:3},(_,i)=><span key={i}><Icon size={18}/></span>)}</div>
          <strong>{label}</strong><small>{info}</small></button>
      })}
    </div></Modal>}
    {dialog==='preview'&&<Modal open className="dc-draft-preview" title={title(page)+' · Draft preview'} size="sm" onClose={close}>{preview}</Modal>}
    {dialog==='history'&&<Modal open title="Published versions" subtitle="Restoring creates a shared draft for all three studios." onClose={close}>
      {!state.history.length&&<p>No published versions yet.</p>}
      {state.history.map(v=><div className="dc-rank" key={v.version}><strong>v{v.version}</strong><span>{new Date(v.publishedAt).toLocaleString()}</span><button className="btn btn-ghost" onClick={()=>commit('restore',v.version)}>Restore to draft</button></div>)}
    </Modal>}
    {dialog==='categories'&&<CategoriesManageModal onClose={close} onChanged={items=>set(prev=>({...prev,catalog:[...prev.catalog.filter(r=>r.type!=='productCategory'),...items.map(r=>({id:r.id,title:r.name,type:'productCategory',image:r.image}))]}))}/>}
  </main>
}
