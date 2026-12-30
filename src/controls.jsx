import {Card,Finish,GlassToggle} from './components/liquid-glass/finish'
import {rings} from './life.mjs'
import {pulse} from './mobile.mjs'
import {GlassDateReel} from './components/liquid-glass/glass-date-reel'
import {GlassSlideToConfirm} from './components/liquid-glass/fast'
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
    <div className="picker-body" data-glass-host=""><Finish floating/>
      <div className="section-title"><h2>{name}</h2><button type="button" className="round" aria-label="Close picker" onClick={close} data-glass-host=""><Finish/><X size={19}/></button></div>
      {children}
    </div>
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
        min="1000-01-01" max="9999-12-31" defaultValue={day} onValueChange={v=>{if(v){show(v)}}}/></div>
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
        defaultValue={hhmm(value)} onValueChange={v=>{if(v){update(minutes(v))}}}/></div>
      <button type="button" className="primary" onClick={() =>{onChange(readSelection.current?minutes(readSelection.current()):draft);update(null)}} data-glass-host=""><Finish tinted/>Set {clock(draft,full)}</button>
    </Popup>}
  </div>
}

export function Filter({value,set,hidden,toggle}){
  const [open,show]=useState(false)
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
    <button type="button" ref={trigger} data-glass-host="" className="filter" aria-label={'Filter tasks, '+value} aria-expanded={open} onClick={()=>show(!open)}><Finish/>{value==='All'?(hidden.length?(3-hidden.length)+' of 3 rings':'Filter'):value==='Remaining'?'To do':'Done'}<ChevronDown size={15}/></button>
    {open&&createPortal(<div ref={menu} className="filter-menu" data-glass-host="" role="group" aria-label="Filter tasks"
      onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)&&e.relatedTarget!==trigger.current)show(false)}}>
      <Finish floating/>
      <div className="segment" aria-label="Task status">{['All','Remaining','Completed'].map((v,i)=><button type="button" key={v} aria-pressed={v===value} onClick={()=>{set(v);show(false)}}>{['All','To do','Done'][i]}</button>)}</div>
      <h3>Show on dial and timeline</h3>
      {rings.map((v,i)=><button key={v} className="filter-option" disabled={hidden.length===2&&!hidden.includes(i)} aria-pressed={!hidden.includes(i)} onClick={()=>toggle(i)}>{v}{!hidden.includes(i)&&<Check size={18}/>}</button>)}
      {hidden.length===2&&<small>Keep at least one ring visible.</small>}
    </div>,document.body)}
  </>
}

export function Confirm({label,cancel,action}){
  return <div className="confirm">
    <GlassSlideToConfirm size="md" onConfirm={()=>{pulse(1);return action()}} pendingLabel="Removing" successLabel="Removed">{label}</GlassSlideToConfirm>
    <button type="button" aria-label="Cancel" onClick={cancel}><X size={18}/></button>
  </div>
}
