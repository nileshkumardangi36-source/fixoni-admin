import { type Section, type RecordItem, type Style, type Page, styleFor, uid, issues, templates, ranking, isMedia, key } from './model'
import { Media } from './Media'
import { LinkEditor, Selection } from './Picker'
import { TimelineEditor, type TimelineSlide } from '../media/TimelineEditor'

function Design({s,patch}:{s:Section;patch:(v:Partial<Section>)=>void}){
  const p=styleFor(s)
  function field(label:string,k:keyof Style,min:number,max:number,step=1){
    return <label>{label} · {p[k]}<input type="range" min={min} max={max} step={step} value={p[k]} onChange={e=>patch({style:{...s.style,[k]:+e.target.value}})}/></label>
  }
  function select(label:string,k:keyof Style,values:(number|string)[]){
    return <label>{label}<select value={p[k]} onChange={e=>patch({style:{...s.style,[k]:typeof values[0]==='number'?+e.target.value:e.target.value}})}>
      {values.map(v=><option key={v} value={v}>{v}</option>)}
    </select></label>
  }
  return <>
    <details><summary>Layout and appearance</summary>
      {field('Side padding','padding',0,32)}
      {field('Vertical spacing','spacing',0,64)}
      {s.type==='divider'?field('Line thickness','height',0,16):<>
        {s.type!=='timeline'&&field('Gap','gap',0,24)}
        {field('Corner radius','radius',0,32)}
        {s.type==='categories'&&field('Columns','columns',2,5)}
        {!['categories','text','banner','featured','list','timeline'].includes(s.type)&&field('Card width','width',110,320)}
        {isMedia(s.type)&&<label>Image ratio<select value={p.ratio} onChange={e=>patch({style:{...s.style,ratio:+e.target.value}})}>{[[1,'1:1'],[.75,'3:4'],[1.9,'1.90:1'],[1.333,'4:3'],[1.778,'16:9'],[.5625,'9:16'],[2,'2:1']].map(([n,v])=><option key={v} value={n}>{v}</option>)}</select></label>}
      </>}
      <div className="dc-colors">
        <label>Background<input type="color" value={p.background} onChange={e=>patch({style:{...s.style,background:e.target.value}})}/></label>
        <label>{s.type==='divider'?'Line':'Text'} colour<input type="color" value={p.color} onChange={e=>patch({style:{...s.style,color:e.target.value}})}/></label>
      </div>
      <button className="dc-soft" onClick={()=>patch({style:{}})}>Reset design</button>
    </details>
    {s.type!=='divider'&&<details><summary>Typography</summary>
      {select('Font','fontFamily',['Default','serif','sans-serif','monospace'])}
      {field('Heading size','fontSize',14,32)}
      {select('Weight','fontWeight',[400,500,600,700,800,900])}
      {field('Line height','lineHeight',1,2,.05)}
      {field('Letter spacing','letterSpacing',-1,3,.1)}
      {field('Maximum lines','maxLines',1,6)}
      {select('Alignment','align',['left','center','right'])}
    </details>}
  </>
}

export function Inspector({s,page,records,patch,busy,start}:{s:Section;page:Page;records:RecordItem[];patch:(v:Partial<Section>)=>void;busy:boolean;start:(b:boolean)=>void}){
  const group=s.type==='collection',explore=page==='explore',timeline=s.type==='timeline'
  if(s.type==='hero') return <div className="dc-fields"><h3>Services hero</h3><p>Uses the live images, text and buttons from Services. Slider edits are live independently of this draft.</p><label><input type="checkbox" checked={s.enabled} onChange={e=>patch({enabled:e.target.checked})}/> Show slider</label></div>
  const warnings=issues(s,records)
  const rank=s.type==='popular'?ranking(records):[]
  const field=(label:string,k:'title'|'name'|'relatedTitle'|'cta'|'subtitle')=><label>{label}<input maxLength={k==='subtitle'?500:256} value={s[k]||''} onChange={e=>patch({[k]:e.target.value})}/></label>
  return <div className="dc-form" inert={timeline&&busy}>
    <div className="dc-cap">Settings</div>
    <h3>{templates[s.type][1]}</h3>
    <label className="dc-check"><input type="checkbox" checked={s.enabled} onChange={e=>patch({enabled:e.target.checked})}/>Show this section</label>
    {!!warnings.length&&<div className="dc-warning">{warnings.map(w=><div key={w}>{w}</div>)}</div>}
    {field('Internal name','name')}
    {group||timeline||explore&&s.type!=='divider'?field(group?'Promotional heading':'Heading','title'):null}
    {group&&field('Related services heading','relatedTitle')}
    {explore&&s.type!=='divider'&&field('Subheading','subtitle')}
    {(group||explore&&s.type!=='divider')&&<label>Description<textarea rows={s.type==='text'?6:2} value={s.description||''} maxLength={8000} onChange={e=>patch({description:e.target.value})}/></label>}
    {(explore||timeline)&&<Design s={s} patch={patch}/>}
    {explore&&s.type!=='divider'&&<details><summary>Section action</summary>{field('Button label','cta')}<LinkEditor records={records} value={s.action} change={action=>patch({action})}/></details>}
    {s.type==='popular'&&<>
      <small>Valid bookings · live ranking. At least two eligible options are required. The first six appear in the app.</small>
      {rank.map((r,i)=><div className="dc-rank" key={r.id}><b>{i+1}</b><span>{r.title}</span><strong>{r.count}</strong></div>)}
      <details><summary>Excluded options</summary>{records.filter(r=>r.type==='option'&&(!r.count||r.enabled===false)).map(r=><p key={r.id}>{r.title} · {r.enabled===false?'Unavailable':'No qualifying bookings'}</p>)}</details>
    </>}
    {timeline && <>
      <div className="dc-cap">Banner slides</div>
      <TimelineEditor slides={s.items as TimelineSlide[]} folder="ads/discovery" aspectRatio={3}
        onBusyChange={start}
        onChange={slides=>patch({items:slides.map(slide=>({id:uid(),enabled:true,...slide}))})}
        fields={i=>{
          const item = s.items[i]
          const update = (changes: Partial<typeof item>) => patch({items:s.items.map((row,j)=>i===j?{...row,...changes}:row)})
          return <>
            <label className="dc-check"><input type="checkbox" checked={item.enabled} onChange={e=>update({enabled:e.target.checked})}/>Show this slide</label>
            <label>Accessible label<input maxLength={500} value={item.alt||''} onChange={e=>update({alt:e.target.value})}/></label>
            <LinkEditor key={item.id} records={records} value={item.action} change={action=>update({action})}/>
          </>
        }}/>
    </>}
    {isMedia(s.type)&&<><div className="dc-cap">Artwork</div>
      <Media section={s} records={records} set={items=>patch({items})} busy={busy} start={start}/></>}
    {group&&<><div className="dc-cap">Related services</div><small>Select at least 6 final service options to publish this collection.</small>
      <Selection types={['option']} records={records} refs={s.services||[]} set={services=>patch({services})}/></>}
    {['list','services','categories'].includes(s.type)&&<>
      {s.type==='categories'&&<small>Leave empty to include all available categories.</small>}
      <Selection types={s.type==='categories'?['category']:s.type==='services'?['option']:['service','sub','option']} records={records}
        refs={s.items.flatMap(i=>i.action?[i.action]:[])} set={refs=>patch({items:refs.map(action=>s.items.find(i=>key(i.action)===key(action))||{id:uid(),action,enabled:true})})}/>
    </>}
  </div>
}
