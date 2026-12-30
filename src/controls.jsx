import {Panel,Card,Finish,GlassToggle} from './components/liquid-glass/finish'
import {rings} from './life.mjs'
import {pulse} from './mobile.mjs'
import {GlassDateReel} from './components/liquid-glass/glass-date-reel'
import {GlassSlideToConfirm} from './components/liquid-glass/glass-slide-to-confirm'
import {useState,useRef,useLayoutEffect,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {ChevronDown,ChevronLeft,ChevronRight,X,Check} from 'lucide-react'
import {key,pretty,clock,minutes,hhmm} from './model.mjs'

const layers=[]
export function dismissTop(){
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

// Keep the real canvas on screen while the dialog fades, including Android Back.
export function dismissPanel(dialog,close){
  if(!dialog?.open||matchMedia('(prefers-reduced-motion:reduce)').matches)return close()
  if(dialog.dataset.closing)return
  dialog.dataset.closing='true'
  dialog.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.986)'}],
    {duration:110,easing:'ease-in',fill:'forwards'})
  setTimeout(()=>{if(dialog.isConnected)close()},110)
}

function Popup({name,close,children}){
  const ref=useRef()
  const dismiss=()=>dismissPanel(ref.current,close)
  useLayoutEffect(()=>{
    const dialog=ref.current
    const locked=document.body.classList.contains('no-scroll')
    document.body.classList.add('no-scroll')
    layers.push(dismiss)
    dialog.showModal()
    return ()=>{
      layers.splice(layers.indexOf(dismiss),1)
      dialog.close()
      if(!locked)document.body.classList.remove('no-scroll')
    }
  },[])
  return createPortal(<dialog className="picker" ref={ref} aria-label={name}
    onCancel={e=>{e.preventDefault();dismiss()}}
    onClick={e=>{e.stopPropagation();if(e.target===ref.current)dismiss()}}>
    <Panel className="picker-body">
      <div className="section-title"><h2>{name}</h2><button type="button" className="round" aria-label="Close picker" onClick={dismiss} data-glass-host=""><Finish/><X size={19}/></button></div>
      {children}
    </Panel>
  </dialog>,document.body)
}

export function DateInput({day,setDay,children,disabled=false}){
  const readSelection=useRef(null)
  const [cursor,show]=useState(null)
  const today=key(new Date())
  const choose=d=>{setDay(d);show(null)}
  return <>
    <button type="button" data-glass-host={children?undefined:""} className={children?'date-pick':'picker-value'} disabled={disabled}
      aria-label={(children?'Go to date':'Date')+', '+pretty(day)} aria-haspopup="dialog" aria-expanded={!!cursor}
      onClick={()=>{show(day)}}>{!children&&<Finish/>}{children||<>{pretty(day,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}<ChevronDown size={16}/></>}</button>
    {cursor&&<Popup name="Choose date" close={()=>show(null)}>
      <div className="reel-frame"><GlassDateReel readSelection={readSelection} mode="date" aria-label="Date" locale="en-GB" intro={false}
        min="1000-01-01" max="9999-12-31" defaultValue={day} onValueChange={v=>{if(v)show(current=>current===null?null:v)}}/></div>
      <button type="button" className="primary" data-glass-host="" onClick={()=>choose(readSelection.current?.()??cursor)}><Finish tinted/>Set {pretty(cursor,{month:'short',day:'numeric',year:'numeric'})}</button>
      <button type="button" className="pick-today" onClick={()=>choose(today)}>Today</button>
    </Popup>}
  </>
}

export function TimeField({label,value,full,onChange}){
  const readSelection=useRef(null)
  const [draft,update]=useState(null)
  return <div className="picker-field">{label}
    <button type="button" className="picker-value" aria-label={label+', '+clock(value,full)} aria-haspopup="dialog" aria-expanded={draft!==null} onClick={()=>update(value)} data-glass-host=""><Finish/>{clock(value,full)}<ChevronDown size={16}/></button>
    {draft!==null&&<Popup name={label} close={()=>update(null)}>
      <div className="reel-frame"><GlassDateReel readSelection={readSelection} mode="time" aria-label={label} intro={false} hourCycle={full?24:12} locale={full?'en-GB':'en-US'}
        defaultValue={hhmm(value)} onValueChange={v=>{if(v)update(current=>current===null?null:minutes(v))}}/></div>
      <button type="button" className="primary" onClick={() =>{onChange(readSelection.current?minutes(readSelection.current()):draft);update(null)}} data-glass-host=""><Finish tinted/>Set {clock(draft,full)}</button>
    </Popup>}
  </div>
}

import {GlassPopupAnchor,GlassPopupSurface,useGlassPopup} from './components/liquid-glass/glass-popup'
import {useId} from 'react'

// Keep both canvases attached until the library finishes the return to the trigger.
function useMenuGlass(open){
  const popup=useGlassPopup({opening:'morph',tempo:'quick',surface:'liquid'})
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
  const [open,show]=useState(false),trigger=useRef(),list=useRef(),id=useId()
  const {popup,visible,attrs}=useMenuGlass(open)
  const selected=options.findIndex(([v])=>String(v)===String(value))
  const close=()=>{show(false);trigger.current?.focus({preventScroll:true})}
  useOutside(open,'[data-choice="'+id+'"]',close)
  useLayoutEffect(()=>{
    if(!open)return
    const el=list.current,anchor=trigger.current,dialog=anchor.closest('dialog')
    function place(){
      const r=anchor.getBoundingClientRect(),box=dialog.getBoundingClientRect()
      const w=Math.min(Math.max(r.width,202),box.width-16)
      el.style.width=w+'px'
      el.style.left=Math.max(box.left+8,Math.min(r.left,box.right-w-8))+'px'
      const items=el.querySelector('[role=listbox]')
      items.style.maxHeight=Math.min(innerHeight,box.height)-32+'px'
      el.style.top=Math.max(box.top+8,Math.min(r.top+r.height/2-el.offsetHeight/2,box.bottom-el.offsetHeight-8))+'px'
    }
    place()
    el.querySelectorAll('[role=option]')[Math.max(0,selected)]?.focus({preventScroll:true})
    window.addEventListener('resize',place)
    dialog.addEventListener('scroll',place)
    return ()=>{window.removeEventListener('resize',place);dialog.removeEventListener('scroll',place)}
  },[open,selected])
  function navigate(e){
    const items=[...list.current.querySelectorAll('[role=option]')]
    const i=items.indexOf(e.target)
    const next={ArrowDown:(i+1)%items.length,ArrowUp:(i+items.length-1)%items.length,Home:0,End:items.length-1}[e.key]
    if(next!=null){e.preventDefault();items[next].focus()}
    if(e.key==='Tab')close()
  }
  return <div className="picker-field" data-choice={id}>{label}
    <button type="button" ref={trigger} className="picker-value" data-glass-fill="" data-glass-host="" aria-label={label+', '+(options[selected]?.[1]??value)}
      aria-expanded={open} aria-haspopup="listbox" aria-controls={visible?id:undefined}
      onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();show(true)}}}
      onClick={()=>show(!open)}><GlassPopupAnchor popup={popup}/><span>{options[selected]?.[1]??value}</span><ChevronDown size={16}/></button>
    {visible&&createPortal(<div ref={list} className="choice-popup" data-choice={id} {...attrs}>
      <GlassPopupSurface popup={popup}/>
      <div role="listbox" id={id} aria-label={label} onKeyDown={navigate}>
        {options.map(([v,text],i)=><button type="button" role="option" key={v} aria-selected={i===selected} tabIndex={-1}
          onClick={()=>{close();change(v)}}>{text}{selected===i&&<Check size={17}/>}</button>)}
      </div>
    </div>,trigger.current.closest('dialog'))}
  </div>
}

export function Filter({value,set,hidden,toggle}){
  const [open,show]=useState(false)
  const {popup,visible,attrs}=useMenuGlass(open)
  const trigger=useRef(),menu=useRef(),position=useRef()
  useOutside(open,'.filter,.filter-menu',()=>show(false))
  useLayoutEffect(()=>{
    if(!open)return
    const el=menu.current
    const place=()=>{
      const b=trigger.current.getBoundingClientRect()
      const below=innerHeight-b.bottom-14
      const above=below<el.scrollHeight&&b.top-14>below
      el.style.maxHeight=Math.max(72,above?b.top-14:below)+'px'
      el.style.left=Math.max(8,Math.min(b.right-el.offsetWidth,innerWidth-el.offsetWidth-8))+'px'
      el.style.top=Math.max(8,above?b.top-el.offsetHeight-6:b.bottom+6)+'px'
      el.style.transformOrigin=above?'bottom right':'top right'
    }
    place()
    position.current=place
    const observer=new ResizeObserver(place)
    observer.observe(el)
    observer.observe(trigger.current)
    el.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
    window.addEventListener('resize',place)
    window.addEventListener('scroll',place,{passive:true})
    return ()=>{position.current=null;observer.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place);trigger.current?.focus({preventScroll:true})}
  },[open])
  useLayoutEffect(()=>{if(open)position.current?.()},[open,hidden.join(',')])
  return <>
    <button type="button" ref={trigger} data-glass-host="" className="filter" aria-label={'Filter tasks, '+value} aria-expanded={open} onClick={()=>show(!open)}><GlassPopupAnchor popup={popup}/>{value==='All'?(hidden.length?(3-hidden.length)+' of 3 rings':'Filter'):value==='Remaining'?'To do':'Done'}<ChevronDown size={15}/></button>
    {visible&&createPortal(<div ref={menu} className="filter-menu" {...attrs} role="group" aria-label="Filter tasks"
      onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)&&e.relatedTarget!==trigger.current)show(false)}}>
      <GlassPopupSurface popup={popup}/>
      <div data-glass-list="">
      <div className="segment" aria-label="Task status">{['All','Remaining','Completed'].map((v,i)=><button type="button" key={v} aria-pressed={v===value} onClick={()=>{set(v);show(false)}}>{['All','To do','Done'][i]}</button>)}</div>
      <h3>Show on dial and timeline</h3>
      {rings.map((v,i)=><button key={v} className="filter-option" disabled={hidden.length===2&&!hidden.includes(i)} aria-pressed={!hidden.includes(i)} onClick={()=>toggle(i)}>{v}{!hidden.includes(i)&&<Check size={18}/>}</button>)}
      {hidden.length===2&&<small>Keep at least one ring visible.</small>}
      </div>
    </div>,document.body)}
  </>
}

export function Confirm({label,cancel,action}){
  return <div className="confirm">
    <GlassSlideToConfirm size="md" onConfirm={()=>{pulse(1);return action()}} pendingLabel="Removing" successLabel="Removed">{label}</GlassSlideToConfirm>
    <button type="button" aria-label="Cancel" onClick={cancel}><X size={18}/></button>
  </div>
}
