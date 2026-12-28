import { Archive, Columns2, GalleryHorizontal, GalleryVertical, Grid2X2, Heading, ImageIcon, Images, List, Minus, TrendingUp } from 'lucide-react'
import { apiRequest } from '../../api/client'
import type { TimelineSlide } from '../../types'

export const templates = {
  hero: [Images, 'Services hero', 'Live slider from Services'],
  categories: [Grid2X2, 'Category icon grid', 'Browse existing service categories.'],
  portrait: [GalleryHorizontal, 'Portrait carousel', 'Swipe through full promotional artwork.'],
  services: [GalleryVertical, 'Final services', 'Bookable options with live prices.'],
  spotlight: [Images, 'In the spotlight', 'Wide, snapping promotional slides.'],
  timeline: [GalleryHorizontal, 'Timeline banner', '3:1 photos and videos with a progress bar and individual destinations.'],
  banner: [ImageIcon, 'Full width banner', 'One image with a destination.'],
  featured: [Columns2, 'Featured cards', 'Two columns of linked cards.'],
  list: [List, 'Vertical service list', 'Stack services with names and prices.'],
  text: [Heading, 'Text and content', 'Add a heading, body and action.'],
  divider: [Minus, 'Spacer and divider', 'Add space or a coloured rule.'],
  collection: [Archive, 'Service collection', 'Portrait slides with related final options.'],
  popular: [TrendingUp, 'Most booked services', 'Ranked automatically by valid bookings.'],
} as const
export type Kind = keyof typeof templates
export type Page = 'home' | 'explore' | 'shop'
export type Action = { type: string; id: string; serviceId?: string; subId?: string }
export type RecordItem = Action & { title: string; image?: string; categoryId?: string; enabled?: boolean; count?: number; priceMinor?: number; mrpMinor?: number; rating?:number; duration?:string }
export type Item = Partial<TimelineSlide> & { id: string; name?: string; label?:string; cta?:string; alt?: string; image?:string; original?: string; enabled: boolean; action?:Action; ctaAction?:Action; fit?:'cover'|'contain'; alignX?:number; alignY?:number }
export const defaults = {
  padding:16, spacing:16, gap:12, columns:4, width:154, height:160, radius:14, background:'#ffffff', color:'#121b2d',
  fontSize:20, fontWeight:700, lineHeight:1.25, letterSpacing:0, fontFamily:'Default', align:'left', maxLines:2, ratio:1
}
export type Style = typeof defaults
export type Section = { id:string; type:Kind; name:string; title:string; subtitle?:string; description?:string; relatedTitle?:string; cta?:string; enabled:boolean; items: Item[]; services?:Action[]; style: Partial<Style>; action?:Action }
export type Draft = Record<Page, Section[]>
export type Result = { draft:Draft; published:Draft; revision:number; history:{version:number;publishedAt:string}[]; catalog:RecordItem[] }
export type Command = 'save'|'publish'|'restore'|'discard'
export async function request(body?:{action:Command; draft: Draft; version?:number; revision:number}) {
  return (await apiRequest<{data:Result}>('/admin/discovery',body ? {method:'PUT',body}:{})).data
}
export const pages:Page[] = ['home','explore','shop']
export const uid = () => crypto.randomUUID()
export const key = (a?:Action)=> a ? a.type + '/' + a.id : ''
export const amount = (n?:number)=>n == null?'':(n/100).toLocaleString('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0})
export const ref = ({type,id,serviceId,subId}:Action):Action=>({type,id,serviceId,subId})
export function styleFor(s:Section):Style {
  const ratio = ['collection','portrait'].includes(s.type) ? .75 : ['spotlight','banner'].includes(s.type) ? 1.9 : 1
  return {...defaults, ratio, ...s.style, ...(s.type==='timeline'?{ratio:3}:{})}
}
export const isMedia = (type:Kind)=>['collection','spotlight','portrait','featured','banner'].includes(type)
export function create(type:Kind):Section {
  const name = templates[type][1]
  return {id:uid(),type,name,title:['banner','divider','timeline'].includes(type)?'':name,enabled:true,style:{},items:[],services:[]}
}
export function move<T>(rows:T[],from:number,to:number) {
  const next=[...rows]
  if(from>=0&&to>=0&&to<rows.length)next.splice(to,0,...next.splice(from,1))
  return next
}
export function destinations(draft:Draft,catalog:RecordItem[]):RecordItem[]{
  return [...catalog,...draft.home.filter(s=>s.type==='collection').map(s=>({id:s.id,type:'collection',title:s.name||s.title,enabled:s.enabled})),
    ...draft.explore.map(s=>({id:s.id,type:'section',title:s.name||s.title,enabled:s.enabled})),
    ...['home','explore','shop','account','activity','services','cart','wishlist'].map(id=>({id,type:'screen',title:id}))]
}
export function ranking(catalog:RecordItem[]){
  return catalog.filter(c=>c.type==='option'&&c.enabled!==false&&Number(c.count)>0).sort((a,b)=>Number(b.count)-Number(a.count)||a.id.localeCompare(b.id))
}
export function issues(s:Section,records:RecordItem[]) {
  const warnings:string[]=[]
  const items=s.items.filter(i=>i.enabled!==false)
  const refs=new Map(records.map(r=>[key(r),r]))
  const available=(a?:Action)=>!!a&&refs.has(key(a))&&refs.get(key(a))?.enabled!==false
  if(isMedia(s.type)&&(!items.length||items.some(i=>!i.image)))warnings.push('Add an image to every active slide.')
  if(s.type==='timeline'&&(!items.length||items.some(i=>!i.url||!i.type)))warnings.push('Add at least one active photo or video.')
  if(['services','list'].includes(s.type)&&!items.length)warnings.push('Select at least one available item.')
  if(s.type==='collection'){
    if(!s.title?.trim()||!s.relatedTitle?.trim())warnings.push('Enter both collection headings.')
    if(new Set((s.services||[]).filter(available).map(key)).size<6)warnings.push('Select at least 6 final service options to publish this collection.')
  }
  if(s.type==='text'&&![s.title,s.subtitle,s.description].some(v=>v?.trim()))warnings.push('Add some text.')
  for(const a of [s.action,...items.flatMap(i=>[i.action,i.ctaAction]),...s.services||[]]){
    if(!a||a.type==='none')continue
    if(a.type==='url'){if(!URL.canParse(a.id)||new URL(a.id).protocol!=='https:')warnings.push('Use a valid HTTPS link.')}
    else if(a.type==='search'){if(!a.id.trim())warnings.push('Enter a search phrase.')}
    else if(!available(a))warnings.push('Replace an unavailable or deleted destination.')
  }
  return [...new Set(warnings)]
}
