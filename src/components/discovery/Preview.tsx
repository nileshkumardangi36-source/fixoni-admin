import {apiRequest} from '../../api/client'
import { useEffect,useState,type CSSProperties } from 'react'
import {Search} from 'lucide-react'
import { SwipeTrack } from '../media/SwipeTrack'
import { TimelinePreview } from '../media/TimelinePreview'
import type { TimelineSlide } from '../../types'
import {type Section,type RecordItem,type Page,type Action,amount,key,styleFor,ranking,isMedia} from './model'

type Slide={image:string;title?:string;subtitle?:string;button?:string}
function LiveHero(){
 const [slides,setSlides]=useState<Slide[]>()
 const [index,go]=useState(0)
 useEffect(()=>{let active=true
 apiRequest<{data:{items:Slide[]}}>('/service-slider').then(({data})=>{if(active)setSlides(data.items.filter(v=>v.image))}).catch(()=>{if(active)setSlides([])})
 return ()=>{active=false}
 },[])
 const slide=slides?.[index]
 if(!slide)return <div style={{padding:16}}>{slides?'No active slides':'Loading slides…'}</div>
 return <div style={{padding:16}}><div className="dc-hero" style={{backgroundImage:'linear-gradient(90deg,#0009,transparent),url("'+slide.image+'")'}}>
 <strong>{slide.title}</strong>{slide.subtitle&&<span>{slide.subtitle}</span>}{slide.button&&<b>{slide.button} ↗</b>}
 </div>{slides.length>1&&<div style={{display:'flex',justifyContent:'center'}}>{slides.map((_,i)=><button key={i} type="button" aria-label={'Slide '+(i+1)} aria-pressed={index===i} onClick={()=>go(i)} style={{color:i===index?'#2259ed':'#bfc7d8'}}>●</button>)}</div>}</div>
}

function Block({section:s,records,select,selected}:{section:Section;records:RecordItem[];select:()=>void;selected:boolean}){
  const [all,showAll]=useState(false)
  const p=styleFor(s)
  const heading:CSSProperties={fontFamily:p.fontFamily==='Default'?'inherit':p.fontFamily,fontWeight:p.fontWeight,fontSize:p.fontSize,letterSpacing:p.letterSpacing,lineHeight:p.lineHeight,WebkitLineClamp:p.maxLines}
  const find=(v?:Action)=>records.find(r=>key(r)===key(v)&&r.enabled!==false)
  const items=s.items.filter(i=>i.enabled!==false)
  const rows=(s.type==='collection'?s.services||[]:items.map(i=>i.action)).map(find).filter(Boolean) as RecordItem[]
  const popular=s.type==='popular'
  const options=popular?ranking(records).slice(0,6):rows
  const category=s.type==='categories'
  const vertical=s.type==='list'
  const group=s.type==='collection'
  const cards=category&&!s.items.length?records.filter(r=>r.type==='category'&&r.enabled!==false):['list','popular','collection','services','categories'].includes(s.type)?options:[]
  const media=isMedia(s.type)
  const grid=s.type==='featured'
  const MediaTrack=grid?'div':SwipeTrack
  const CardTrack=category||vertical||all?'div':SwipeTrack
  if(s.enabled===false||popular&&options.length<2||(media||s.type==='timeline')&&!items.length)return null
  return <section data-kind={s.type} className={'dc-block '+(selected?'dc-picked':'')} onClick={select} id={'dc-'+s.id}
      style={s.type==="hero"||s.type==="divider"?{backgroundColor:"white"}:{padding:p.spacing+'px '+p.padding+'px',backgroundColor:p.background,color:p.color,textAlign:p.align as CSSProperties['textAlign']}}>
    {s.type==='hero'?<LiveHero/>:s.type==='divider'?<div style={{backgroundColor:s.style.color||'#edf0f4',height:s.style.height??1}}/>:<>
      {s.title&&<h3 style={heading}>{s.title}</h3>}
      {s.subtitle&&<p>{s.subtitle}</p>}
      {!group&&s.description&&<p>{s.description}</p>}
      {s.type==='timeline'&&<TimelinePreview slides={items as TimelineSlide[]} aspectRatio={3} radius={p.radius}/>}
      {media&&<MediaTrack className={grid?'dc-grid':'dc-track'} style={{gap:p.gap}}>
      {items.map(item=><div key={item.id} style={{flexBasis:items.length===1||s.type==='banner'?'100%':s.style.width||'85%'}} title={find(item.action)?.title}>
        <img src={item.image} alt={item.alt||''} style={{aspectRatio:p.ratio,borderRadius:p.radius,objectFit:item.fit||'cover',objectPosition:((item.alignX||0)+1)*50+'% '+((item.alignY||0)+1)*50+'%'}}/>
        {item.label&&<b>{item.label}</b>}{item.cta&&<span>{item.cta}</span>}
      </div>)}</MediaTrack>}
      {group&&<>
        <hr/>
        {options.length>6&&<button className="dc-all" onClick={()=>showAll(!all)}>{all?'Show less':'See all'}</button>}
        <h3 style={heading}>{s.relatedTitle}</h3>{s.description&&<p>{s.description}</p>}
      </>}
      {!!cards.length&&<CardTrack className={category?'dc-grid':vertical||all?'dc-vertical':'dc-track'} style={{gap:p.gap,gridTemplateColumns:category?'repeat('+p.columns+', minmax(0, 1fr))':undefined}}>
        {(group&&!all?cards.slice(0,6):cards).map(row=><div key={key(row)} style={{flexBasis:p.width}}>
          <div className="dc-cover" style={{borderRadius:p.radius}}>
            {row.image&&<img src={row.image} loading="lazy" alt=""/>}{row.type==='option'&&<span>Add</span>}
          </div>
          <div><b>{row.title}</b>{row.rating ? <small>★ {row.rating}</small>:null}{row.duration&&<small>{row.duration}</small>}<strong>{amount(row.priceMinor)} {(row.mrpMinor||0)>(row.priceMinor||0)&&<s>{amount(row.mrpMinor)}</s>}</strong></div>
        </div>)}
      </CardTrack>}
      {s.cta&&<span>{s.cta}</span>}
    </>}
  </section>
}

export function Preview({page,rows,records,selected,select}:{page:Page;rows:Section[];records:RecordItem[];selected?:string;select?:(id:string)=>void}){
  return <div className="dc-phone" data-page={page}>
    <div className="dc-phone-title"><strong>Fixoni</strong><span>{page}</span></div>
    <div className="dc-search"><Search size={15}/>Search {page==='shop'?'products':'products and services'}</div>
    {rows.map(s=><Block key={s.id} section={s} selected={selected===s.id} select={()=>select?.(s.id)} records={records}/>)}
    {!rows.some(r=>r.enabled)&&<p className="dc-blank">Add or show a section to preview it here.</p>}
  </div>
}
