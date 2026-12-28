import {useState, type ReactNode} from 'react'
import {ChevronDown,ChevronUp,GripVertical,Search,X} from 'lucide-react'
import {Modal} from '../ui/Modal'
import {type RecordItem,type Action,key,ref,amount,move} from './model'

const names:Record<string,string>={category:'Service category',service:'Main service',sub:'Sub-service',option:'Final option',collection:'Home collection',section:'Explore section',product:'Product',productCategory:'Product category',screen:'App screen',search:'Shop search',url:'External link'}
export function RowTools({rows,index,reorder,remove,children}:{rows:number;index:number;reorder:(src:number,dst:number)=>void;remove:()=>void;children:ReactNode}){
  return <div className="dc-order" draggable onDragStart={e=>{e.stopPropagation();e.dataTransfer.setData('text/plain',String(index))}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();e.stopPropagation();const v=e.dataTransfer.getData('text/plain');if(/^\d+$/.test(v))reorder(Number(v),index)}}>
    <GripVertical size={15}/>{children}
    <button title="Move up" disabled={!index} onClick={()=>reorder(index,index-1)}><ChevronUp size={15}/></button>
    <button title="Move down" disabled={index===rows-1} onClick={()=>reorder(index,index+1)}><ChevronDown size={15}/></button>
    <button title="Remove" onClick={remove}><X size={15}/></button>
  </div>
}

export function Picker({records,types,selected=[],close,apply,single=false,images=false}:{records:RecordItem[];types:string[];selected?:Action[];close:()=>void;apply:(a:Action[])=>void;single?:boolean;images?:boolean}){
  const [picked,setPicked]=useState(selected)
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState({categoryId:'',serviceId:'',subId:'',type:''})
  const reset=(type:string)=>setFilter({type,categoryId:'',serviceId:'',subId:''})
  const service=types.some(t=>['service','sub','option'].includes(t))
  const matches=records.filter(r=>types.includes(r.type)&&(!images||!!r.image)&&
    (!filter.type||r.type===filter.type)&&(!filter.categoryId||r.categoryId===filter.categoryId)&&
    (!filter.serviceId||r.serviceId===filter.serviceId||r.id===filter.serviceId)&&
    (!filter.subId||r.subId===filter.subId||r.id===filter.subId)&&r.title.toLowerCase().includes(query.trim().toLowerCase()))
  const [limit,setLimit]=useState(50)
  const chosen = new Set(picked.map(key))
  function change(row:RecordItem){
    if(single){apply([ref(row)]);close();return}
    setPicked(chosen.has(key(row))?picked.filter(v=>key(v)!==key(row)):[...picked,ref(row)])
  }
  return <Modal open title={images?'Choose existing artwork':single?'Choose destination':'Select catalog items'} size="lg" onClose={close}
    subtitle={matches.length+' matching records'} footer={<><button className="btn btn-ghost" onClick={close}>Cancel</button>{!single&&<button className="btn btn-primary" onClick={()=>{apply(picked);close()}}>Apply · {picked.length} selected</button>}</>}>
    <div className="dc-pick">
      <label className="dc-search"><Search size={17}/><input autoFocus type="search" placeholder="Search by name" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="dc-filters">
        {types.length>1&&<select aria-label="Item type" value={filter.type} onChange={e=>reset(e.target.value)}><option value="">All types</option>{types.map(t=><option value={t} key={t}>{names[t]}</option>)}</select>}
        {service&&<select aria-label="Category" value={filter.categoryId} onChange={e=>setFilter({...filter,categoryId:e.target.value,serviceId:'',subId:''})}><option value="">All categories</option>{records.filter(r=>r.type==='category').map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>}
        {types.some(t=>['sub','option'].includes(t))&&<select aria-label="Main service" value={filter.serviceId} onChange={e=>setFilter({...filter,serviceId:e.target.value,subId:''})}><option value="">All services</option>{records.filter(r=>r.type==='service'&&(!filter.categoryId||r.categoryId===filter.categoryId)).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>}
        {types.includes('option')&&<select aria-label="Sub-service" value={filter.subId} onChange={e=>setFilter({...filter,subId:e.target.value})}><option value="">All sub-services</option>{records.filter(r=>r.type==='sub'&&(!filter.categoryId||r.categoryId===filter.categoryId)&&(!filter.serviceId||r.serviceId===filter.serviceId)).map(r=><option key={r.id} value={r.subId||r.id}>{r.title}</option>)}</select>}
      </div>
      <div className="dc-results">
        {!matches.length&&<p>No matching records. Try another filter.</p>}
        {matches.slice(0,limit).map(r=><button key={key(r)} onClick={()=>change(r)} disabled={r.enabled===false&&!chosen.has(key(r))} aria-pressed={chosen.has(key(r))}>
          {r.image&&<img loading="lazy" alt="" src={r.image}/>}
          <span><strong>{r.title}</strong><small>{names[r.type]} · {r.enabled===false?'Unavailable':'Available'}</small></span>
          <b>{amount(r.priceMinor)}</b>{chosen.has(key(r))?'✓':''}
        </button>)}
        {matches.length>limit&&<button onClick={()=>setLimit(limit+50)}>Show more</button>}
      </div>
    </div>
  </Modal>
}

export function LinkEditor({records,value,change,label='Destination'}:{records:RecordItem[];value?:Action;change:(a:Action)=>void;label?:string}){
  const [picking,setPicking]=useState(false)
  const type=value?.type||'none'
  const target=records.find(r=>key(r)===key(value))
  return <div className="dc-link">
    <label>{label}<select value={type} onChange={e=>{change({type:e.target.value,id:''});setPicking(!['none','url','search'].includes(e.target.value))}}>
      <option value="none">No action</option>{Object.entries(names).map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>
    {['url','search'].includes(type)?<input aria-label={names[type]} placeholder={type==='url'?'https://':'Search phrase'} value={value?.id||''} onChange={e=>change({type,id:e.target.value})}/>:type!=='none'&&<button className="dc-soft" onClick={()=>setPicking(true)}>{target?.title||'Choose '+names[type]}</button>}
    {picking&&<Picker records={records} single types={[type]} close={()=>setPicking(false)} apply={rows=>change(rows[0])}/>}
  </div>
}

export function Selection({types,records,refs,set}:{types:string[];records:RecordItem[];refs:Action[];set:(v:Action[])=>void}){
  const [open,toggle]=useState(false)
  return <>
    <button className="dc-soft" onClick={()=>toggle(true)}>Choose {types[0]==='category'?'categories':'services'} · {refs.length}</button>
    {open&&<Picker records={records} selected={refs} types={types} close={()=>toggle(false)} apply={set}/>}
    {refs.map((r,i)=>{
      const item=records.find(n=>key(r)===key(n))
      return <RowTools key={key(r)} rows={refs.length} index={i} remove={()=>set(refs.filter((_,j)=>j!==i))} reorder={(a,b)=>set(move(refs,a,b))}>
        <span>{item?.title||'Missing item'}<small>{!item||item.enabled===false?'Unavailable':amount(item.priceMinor)}</small></span>
      </RowTools>
    })}
  </>
}
