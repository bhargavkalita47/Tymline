import {pulse} from './mobile.mjs'
import {GlassDateReel} from './components/liquid-glass/glass-date-reel'
import {GlassPopover,GlassPopoverContent,GlassPopoverTrigger,GlassPopoverClose,GlassPopoverTitle} from './components/liquid-glass/glass-popover'
import {GlassSlideToConfirm} from './components/liquid-glass/glass-slide-to-confirm'
import {GlassLayer} from './components/liquid-glass/glass-layer'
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

function Popup({name,close,children}){
  const ref=useRef()
  useLayoutEffect(()=>{
    const dialog=ref.current
    const locked=document.body.classList.contains('no-scroll')
    document.body.classList.add('no-scroll')
    layers.push(close)
    dialog.showModal()
    return ()=>{
      layers.splice(layers.indexOf(close),1)
      dialog.close()
      if(!locked)document.body.classList.remove('no-scroll')
    }
  },[])
  return createPortal(<dialog className="picker" ref={ref} aria-label={name}
    onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{e.stopPropagation();if(e.target===ref.current)close()}}>
    <div className="picker-body" data-glass-host=""><GlassLayer surface="frosted" look={{amount:0.88,color:"rgba(26,27,35,0.86)",adaptive:false}} swell={false}/>
      <div className="section-title"><h2>{name}</h2><button type="button" className="round" aria-label="Close picker" onClick={close} data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/><X size={19}/></button></div>
      {children}
    </div>
  </dialog>,document.body)
}

export function DateInput({day,setDay,children,disabled=false}){
  const [cursor,show]=useState(null)
  const today=key(new Date())
  const choose=d=>{setDay(d);show(null)}
  return <>
    <button type="button" data-glass-host={children?undefined:""} className={children?'date-pick':'picker-value'} disabled={disabled}
      aria-label={(children?'Go to date':'Date')+', '+pretty(day)} aria-haspopup="dialog" aria-expanded={!!cursor}
      onClick={()=>{show(day)}}>{!children&&<GlassLayer surface="hybrid" swell={false}/>}{children||<>{pretty(day,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}<ChevronDown size={16}/></>}</button>
    {cursor&&<Popup name="Choose date" close={()=>show(null)}>
      <div className="reel-frame"><GlassDateReel mode="date" aria-label="Date" locale="en-GB" intro={false}
        min="1000-01-01" max="9999-12-31" defaultValue={day} onValueChange={v=>{if(v){pulse(2);show(v)}}}/></div>
      <button type="button" className="primary" data-glass-host="" onClick={()=>choose(cursor)}><GlassLayer material="tinted" swell={false}/>Set {pretty(cursor,{month:'short',day:'numeric',year:'numeric'})}</button>
      <button type="button" className="pick-today" onClick={()=>choose(today)}>Today</button>
    </Popup>}
  </>
}

export function TimeField({label,value,full,onChange}){
  const [draft,update]=useState(null)
  return <div className="picker-field">{label}
    <button type="button" className="picker-value" aria-label={label+', '+clock(value,full)} aria-haspopup="dialog" aria-expanded={draft!==null} onClick={()=>update(value)} data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/>{clock(value,full)}<ChevronDown size={16}/></button>
    {draft!==null&&<Popup name={label} close={()=>update(null)}>
      <div className="reel-frame"><GlassDateReel mode="time" aria-label={label} intro={false} hourCycle={full?24:12} locale={full?'en-GB':'en-US'}
        defaultValue={hhmm(value)} onValueChange={v=>{if(v){pulse(2);update(minutes(v))}}}/></div>
      <button type="button" className="primary" onClick={() =>{onChange(draft);update(null)}} data-glass-host=""><GlassLayer material="tinted" swell={false} flash={0.14}/>Set {clock(draft,full)}</button>
    </Popup>}
  </div>
}

export function Filter({value,set}){
  return <GlassPopover surface="hybrid" from="top">
    <GlassPopoverTrigger className="filter" aria-label={'Filter tasks, '+value}>{value}<ChevronDown size={15}/></GlassPopoverTrigger>
    <GlassPopoverContent className="filter-menu" align="end" over="edge">
      <GlassPopoverTitle>Filter tasks</GlassPopoverTitle>
      {['All','Remaining','Completed'].map(v=><GlassPopoverClose key={v} className="filter-option" aria-pressed={v===value} onClick={()=>set(v)}>{v}{v===value&&<Check size={18}/>}</GlassPopoverClose>)}
    </GlassPopoverContent>
  </GlassPopover>
}

export function Confirm({label,cancel,action}){
  return <div className="confirm">
    <GlassSlideToConfirm size="md" onConfirm={()=>{pulse(1);return action()}} pendingLabel="Removing" successLabel="Removed">{label}</GlassSlideToConfirm>
    <button type="button" aria-label="Cancel" onClick={cancel}><X size={18}/></button>
  </div>
}
