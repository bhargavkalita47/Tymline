import {Pane} from './pieces'
import {GlassSelect} from './components/liquid-glass/glass-select'
import {Tabs,Button,Finish} from './components/liquid-glass/finish'
import {rings} from './life.mjs'
import {pulse} from './mobile.mjs'
import {GlassDateReel} from './components/liquid-glass/glass-date-reel'
import {GlassSlideToConfirm} from './components/liquid-glass/glass-slide-to-confirm'
import {useState,useRef,useLayoutEffect,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {ChevronDown,X,Check} from 'lucide-react'
import {key,pretty,clock,minutes,hhmm} from './model.mjs'

const layers=[]
export function dismissTop(){
  const select=document.querySelector('.plan-choice [aria-expanded=true]')
  if(select){
    const active=document.activeElement
    ;(active&&active!==document.body?active:select).dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}))
    return true
  }
  if(!layers.length)return false
  layers.at(-1)()
  return true
}
export function useOutside(active,inside,close){
  const latest=useRef(close)
  latest.current=close
  useEffect(()=>{
    if(!active)return
    const cancel=()=>latest.current()
    const outside=e=>{
      if(layers.at(-1)===cancel&&!e.target.closest(inside))cancel()
    }
    layers.push(cancel)
    document.addEventListener('pointerdown',outside,true)
    return ()=>{
      layers.splice(layers.indexOf(cancel),1)
      document.removeEventListener('pointerdown',outside,true)
    }
  },[active,inside])
}

function Popup({name,close,children}){
  useLayoutEffect(()=>{
    layers.push(close)
    return ()=>{layers.splice(layers.indexOf(close),1)}
  },[])
  return <Pane title={name} close={close} picker>{children}</Pane>
}

export function DateInput({day,setDay,children,disabled=false}){
  const readSelection=useRef(null)
  const [cursor,show]=useState(null)
  const today=key(new Date())
  const choose=d=>{setDay(d);show(null)}
  return <>
    <button type="button" data-glass-host={children?undefined:""} className={children?'date-pick':'picker-value'} disabled={disabled}
      aria-label={(children?'Go to date':'Date')+', '+pretty(day)} aria-haspopup="dialog" aria-expanded={!!cursor}
      onClick={()=>{show(day)}}>{!children&&<Finish field/>}{children||<>{pretty(day,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}<ChevronDown size={16}/></>}</button>
    {cursor&&<Popup name="Choose date" close={()=>show(null)}>
      <div className="reel-frame"><GlassDateReel readSelection={readSelection} mode="date" aria-label="Date" locale="en-GB" intro={false}
        min="1000-01-01" max="9999-12-31" defaultValue={day} onValueChange={v=>{if(v)show(current=>current===null?null:v)}}/></div>
      <button type="button" className="primary" data-glass-host="" onClick={()=>choose(readSelection.current?.()??cursor)}><Finish tinted/>Set {pretty(cursor,{month:'short',day:'numeric',year:'numeric'})}</button>
      <Button className="pick-today" onClick={()=>choose(today)}>Today</Button>
    </Popup>}
  </>
}

export function TimeField({label,value,full,onChange}){
  const readSelection=useRef(null)
  const [draft,update]=useState(null)
  return <div className="picker-field">{label}
    <button type="button" className="picker-value" aria-label={label+', '+clock(value,full)} aria-haspopup="dialog" aria-expanded={draft!==null} onClick={()=>update(value)} data-glass-host=""><Finish field/>{clock(value,full)}<ChevronDown size={16}/></button>
    {draft!==null&&<Popup name={label} close={()=>update(null)}>
      <div className="reel-frame"><GlassDateReel readSelection={readSelection} mode="time" aria-label={label} intro={false} hourCycle={full?24:12} locale={full?'en-GB':'en-US'}
        defaultValue={hhmm(value)} onValueChange={v=>{if(v)update(current=>current===null?null:minutes(v))}}/></div>
      <button type="button" className="primary" onClick={() =>{onChange(readSelection.current?minutes(readSelection.current()):draft);update(null)}} data-glass-host=""><Finish tinted/>Set {clock(draft,full)}</button>
    </Popup>}
  </div>
}

import {GlassPopupAnchor,GlassPopupSurface,useGlassPopup} from './components/liquid-glass/glass-popup'


// Keep both canvases attached until the library finishes the return to the trigger.
function useMenuGlass(open){
  const popup=useGlassPopup({opening:'morph',compact:true,tempo:'quick',surface:'liquid'})
  const [held,hold]=useState(false)
  useLayoutEffect(()=>{
    if(open){hold(true);return}
    if(!held)return
    const timer=setTimeout(()=>hold(false),matchMedia('(prefers-reduced-motion:reduce)').matches?0:320)
    return ()=>clearTimeout(timer)
  },[open,held])
  return {popup,visible:open||held,attrs:{
    'data-glass-popup':'','data-glass-skip':'','data-open':open?'':undefined,
    'data-ending-style':open?undefined:'','aria-hidden':!open,inert:!open,
    onAnimationEnd:e=>{if(!open&&e.animationName==='glass-hold')hold(false)}
  }}
}

export function Choice({label,value,options,change}){
  return <GlassSelect className="plan-choice" label={label} tempo="quick" value={String(value)}
    options={options.map(([v,label])=>({value:String(v),label}))}
    onValueChange={next=>{const opt=options.find(([v])=>String(v)===next);if(opt)change(opt[0])}}/>
}

export function Filter({value,set,hidden,toggle}){
  const [open,show]=useState(false)
  const {popup,visible,attrs}=useMenuGlass(open)
  const trigger=useRef(),menu=useRef(),position=useRef()
  useOutside(open,'.filter,.filter-menu,.filter-dismiss',()=>show(false))
  useLayoutEffect(()=>{
    if(!open)return
    const el=menu.current
    const list=el.querySelector('[data-glass-list]')
    const place=()=>{
      const b=trigger.current.getBoundingClientRect()
      const height=window.innerHeight
      if(b.bottom<=0||b.top>=height){show(false);return}
      // The morph shares one edge with the button. Slide only as far
      // as necessary when neither side has room for the whole card.
      const margin=12
      const h=Math.min(list.scrollHeight+el.offsetHeight-el.clientHeight,height-2*margin)
      const above=b.top+h>height-margin&&b.bottom>height-b.top
      const top=Math.max(margin,Math.min(above?b.bottom-h:b.top,height-margin-h))
      el.style.left=Math.max(margin,Math.min(b.right-el.offsetWidth,innerWidth-el.offsetWidth-margin))+'px'
      el.style.top=top+'px'
    }
    place()
    position.current=place
    const observer=new ResizeObserver(place)
    observer.observe(el)
    observer.observe(trigger.current)
    if(trigger.current.matches(':focus-visible'))el.querySelector('[aria-checked=true],[aria-selected=true],button')?.focus({preventScroll:true})
    window.addEventListener('resize',place)
    window.addEventListener('scroll',place,{passive:true})
    return ()=>{position.current=null;observer.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place);if(document.activeElement===document.body||el.contains(document.activeElement))trigger.current?.focus({preventScroll:true})}
  },[open])
  useLayoutEffect(()=>{if(open)position.current?.()},[open,hidden.join(',')])
  return <>
    <button type="button" ref={trigger} data-glass-host="" className="filter" aria-label={'Filter tasks, '+value} aria-expanded={open} onClick={()=>show(!open)}><GlassPopupAnchor popup={popup}/>{value==='All'?(hidden.length?(3-hidden.length)+' of 3 rings':'Filter'):value==='Remaining'?'To do':'Done'}<ChevronDown size={15}/></button>
    {visible&&createPortal(<>
    {open&&<div className="filter-dismiss" data-glass-skip="" aria-hidden="true" onClick={()=>show(false)}/>}
    <div ref={menu} className="filter-menu" {...attrs} role="group" aria-label="Filter tasks"
      onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget)&&e.relatedTarget!==trigger.current)show(false)}}>
      <GlassPopupSurface popup={popup}/>
      <div data-glass-list="">
      <Tabs size="sm" className="plan-tabs" aria-label="Task status" value={value} options={['All','Remaining','Completed'].map((v,i)=>({value:v,label:['All','To do','Done'][i]}))} onValueChange={v=>{set(v);show(false)}}/>
      <h3>Rings <span>{3-hidden.length} of 3</span></h3>
      {rings.map((v,i)=><button key={v} className="filter-option" aria-disabled={hidden.length===2&&!hidden.includes(i)} aria-pressed={!hidden.includes(i)} onClick={()=>{if(hidden.length<2||hidden.includes(i))toggle(i)}}><span>{v.split(' · ')[0]} <small>{v.split(' · ')[1]}</small></span>{!hidden.includes(i)&&<Check size={18}/>}</button>)}

      </div>
    </div></>,document.body)}
  </>
}

export function Confirm({label,cancel,action}){
  const row=useRef(null)
  useLayoutEffect(()=>{row.current.scrollIntoView({block:'nearest',inline:'nearest'})},[])
  const replace=label==='Replace data'
  const caption=replace?'Slide to restore':'Slide to delete'
  const context=label.startsWith('Slide to ')?null:label
  return <div className="confirm" ref={row}>
    {context&&<small className="confirm-scope">{context}</small>}
    <div className="confirm-track">
      <GlassSlideToConfirm size="md" hint={false} shimmer={false} onConfirm={()=>{pulse(1);return action()}}
        pendingLabel={replace?'Restoring':'Deleting'} successLabel={replace?'Restored':'Deleted'}>{caption}</GlassSlideToConfirm>
    </div>
    <Button className="cancel-slide" type="button" aria-label="Cancel" onClick={cancel}><X size={18}/></Button>
  </div>
}
