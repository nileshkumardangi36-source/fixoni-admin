import { useState } from 'react'
import { ImageUploadZone } from '../products/ImageUploadZone'
import { uploadImage } from '../../api/uploads'
import { Modal } from '../ui/Modal'
import { setAdminUploadMetadata } from '../../utils/adminMediaUploadSession'
import { LinkEditor, Picker, RowTools } from './Picker'
import { type Section, type Item, type RecordItem, key, move, styleFor, uid } from './model'

// The media library uses the 'ads' root for the advertisements.edit permission.
async function uploadArtwork(file: File) {
  const { data } = await uploadImage(file, 'ads/discovery')
  return data.url
}

function Crop({src,ratio,apply,close}:{src:string;ratio:number;apply:(url:string)=>void;close:()=>void}) {
  const [image,setImage]=useState<HTMLImageElement>()
  const [zoom,setZoom]=useState(1)
  const [x,setX]=useState(.5)
  const [y,setY]=useState(.5)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [size,setSize]=useState(ratio===.75?1080:ratio===1.9?1520:1200)
  const w=image?.naturalWidth||1,h=image?.naturalHeight||1
  const width=Math.min(w,h*ratio)/zoom,height=width/ratio
  const left=(w-width)*x,top=(h-height)*y
  async function upload(){
    if(!image)return
    setBusy(true)
    try{
      const canvas=document.createElement('canvas')
      canvas.width=Math.round(Math.min(width,size,1600*ratio))
      canvas.height=Math.round(canvas.width/ratio)
      canvas.getContext('2d')!.drawImage(image,left,top,width,height,0,0,canvas.width,canvas.height)
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',.93))
      if(!blob)throw new Error('Try a larger image.')
      const file=new File([blob],'discovery-crop.webp',{type:blob.type})
      setAdminUploadMetadata(file,{name:'Discovery crop '+canvas.width+' × '+canvas.height,tags:['discovery','crop']})
      apply(await uploadArtwork(file))
      close()
    }catch(e){setError(e instanceof Error?e.message:'Could not save crop.');setBusy(false)}
  }
  return <Modal open onClose={close} loading={busy} size="sm" title="Crop a copy" subtitle="The original stays in your media library." footer={<><button disabled={busy} className="btn btn-ghost" onClick={close}>Cancel</button><button disabled={busy||!image} className="btn btn-primary" onClick={upload}>{busy?'Uploading…':'Use crop'}</button></>}>
    <div className="dc-crop">
      <div style={{aspectRatio:ratio,maxWidth:'min(100%, '+ratio*38+'vh)'}}>
        <img src={src} crossOrigin="anonymous" alt="Crop preview" onLoad={e=>setImage(e.currentTarget)} onError={()=>setError('This image cannot be edited in the browser. Upload a local copy.')} style={{width:w/width*100+'%',height:h/height*100+'%',left:-left/width*100+'%',top:-top/height*100+'%'}}/>
      </div>
      <label>Zoom<input type="range" step=".01" min={1} max={4} value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
      <label>Horizontal<input type="range" step=".01" min={0} max={1} value={x} onChange={e=>setX(+e.target.value)}/></label>
      <label>Vertical<input type="range" step=".01" min={0} max={1} value={y} onChange={e=>setY(+e.target.value)}/></label>
      <label>Maximum width · {size}px<input type="range" min={320} max={1600} step={20} value={size} onChange={e=>setSize(+e.target.value)}/></label>
      {error&&<p role="alert">{error}</p>}
    </div>
  </Modal>
}

export function Media({section,records,set,busy,start}:{section:Section;records:RecordItem[];set:(items:Item[])=>void;busy:boolean;start:(b:boolean)=>void}){
  const items=section.items
  const [active,pick]=useState('')
  const [progress,status]=useState('')
  const [modal,show]=useState('')
  const [error,report]=useState('')
  const item=items.find(i=>i.id===active)||items[0]
  const ratio=styleFor(section).ratio
  const patch=(v:Partial<Item>)=>set(items.map(i=>i===item?{...i,...v}:i))
  function attach(images:string[],replace:boolean){
    if(!images.length)return
    if(replace&&item){patch({image:images[0],original:images[0],alignX:0,alignY:0});return}
    const added=images.map(image=>({id:uid(),image,original:image,enabled:true}))
    set([...items,...added])
    pick(added[0].id)
  }
  function upload(replace:boolean){
    return <ImageUploadZone variant="panel" multiple={!replace&&section.type!=='banner'} uploading={busy}
      label={replace?'Replace image':'Add artwork'} hint="JPG, PNG or WebP · click or drop"
      onExisting={assets=>{report('');attach(assets.map(a=>a.url),replace)}}
      onFiles={async files=>{
        start(true);report('')
        const urls:string[]=[]
        try{
          for(const file of Array.from(files)){
            status('Uploading '+(urls.length+1)+' of '+files.length)
            if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw new Error('Choose a JPG, PNG, AVIF or WebP image.')
            urls.push(await uploadArtwork(file))
          }
        }catch(e){report(e instanceof Error?e.message:'Please try another image.')}
        finally{attach(urls,replace);start(false);status('')}
      }}/>
  }
  const guide=<small>Recommended aspect ratio: {ratio===.75?'3:4':ratio===1.9?'1.90:1':ratio===1?'1:1':ratio+':1'}<br/>Recommended resolution: {ratio===.75?'1080 × 1440':ratio===1.9?'1520 × 800':Math.round(1200*Math.min(ratio,1))+' × '+Math.round(1200/Math.max(ratio,1))} px</small>
  return <>
    {(section.type!=='banner'||!items.length)&&<>{upload(false)}{guide}
      <button className="dc-soft" onClick={()=>show('add')}>Choose service image</button></>}
    {progress&&<small role="status">{progress}</small>}{error&&<p role="alert">{error}</p>}
    {items.map((v,i)=><RowTools key={v.id} rows={items.length} index={i} remove={()=>{if(window.confirm('Remove this slide from the draft?'))set(items.filter(n=>n!==v))}} reorder={(a,b)=>set(move(items,a,b))}>
      <button aria-pressed={item===v} onClick={()=>pick(v.id)}><img alt="" src={v.image}/>{v.enabled===false?'Hidden · ':''}{v.name||'Slide '+(i+1)}</button>
    </RowTools>)}
    {item&&<>
      <label className="dc-check"><input type="checkbox" checked={item.enabled!==false} onChange={e=>patch({enabled:e.target.checked})}/>Visible slide</label>
      <label>Internal name<input maxLength={100} value={item.name||''} onChange={e=>patch({name:e.target.value})}/></label>
      <label>Image description<textarea placeholder="Describe the artwork for screen readers" value={item.alt||''} maxLength={220} onChange={e=>patch({alt:e.target.value})}/></label>
      <LinkEditor records={records} value={item.action} change={action=>patch({action})}/>
      {section.type!=='collection'&&section.type!=='spotlight'&&<details><summary>Label and action</summary>
        <label>Label<input value={item.label||''} onChange={e=>patch({label:e.target.value})}/></label>
        <label>Button text<input value={item.cta||''} onChange={e=>patch({cta:e.target.value})}/></label>
        <LinkEditor records={records} value={item.ctaAction} change={ctaAction=>patch({ctaAction})} label="Button destination"/>
      </details>}
      <details><summary>Adjust or replace image</summary>
        {upload(true)}{guide}
        <button className="dc-soft" onClick={()=>show('replace')}>Use service image</button>
        <button className="dc-soft" onClick={()=>show('crop')}>Crop and resize</button>
        {item.original&&item.original!==item.image&&<button className="dc-soft" onClick={()=>patch({image:item.original})}>Restore original</button>}
        <label>Image fit<select value={item.fit||'cover'} onChange={e=>patch({fit:e.target.value as Item['fit']})}><option value="cover">Cover</option><option value="contain">Contain</option></select></label>
        {(['alignX','alignY'] as const).map(k=><label key={k}>{k==='alignX'?'Horizontal':'Vertical'} alignment<input type="range" min={-1} max={1} step={.05} value={item[k]||0} onChange={e=>patch({[k]:+e.target.value})}/></label>)}
      </details>
    </>}
    {modal==='crop'&&item?.image&&<Crop src={item.original||item.image} ratio={ratio} close={()=>show('')} apply={image=>patch({original:item.original||item.image,image})}/>}
    {(modal==='add'||modal==='replace')&&<Picker records={records} types={['service','category','sub','option']} single images close={()=>show('')} apply={([v])=>attach([records.find(r=>key(r)===key(v))!.image!],modal==='replace')}/>}
  </>
}
