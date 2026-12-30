import {GlassLayer} from './components/liquid-glass/glass-layer'
import {useState,useRef,useLayoutEffect,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {ChevronDown,ChevronLeft,ChevronRight,X,Check} from 'lucide-react'
import {key,date,month,monday,shift,range,pretty,weekdays,clock,pad} from './model.mjs'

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
    // Wheel offsets are available only once the dialog is in the top layer.
    for(const wheel of dialog.querySelectorAll('.picker-wheel')){
      wheel.scrollTop=Number(wheel.dataset.index)*44
    }
    return ()=>{
      layers.splice(layers.indexOf(close),1)
      dialog.close()
      if(!locked)document.body.classList.remove('no-scroll')
    }
  },[])
  return createPortal(<dialog className="picker" ref={ref} aria-label={name}
    onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{e.stopPropagation();if(e.target===ref.current)close()}}>
    <div className="picker-body" data-glass-host=""><GlassLayer surface="hybrid" floating swell={false} flash={0.14}/>
      <div className="section-title"><h2>{name}</h2><button type="button" className="round" aria-label="Close picker" onClick={close} data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/><X size={19}/></button></div>
      {children}
    </div>
  </dialog>,document.body)
}

export function DateInput({day,setDay,children,disabled=false}){
  const [cursor,show]=useState(null)
  const [months,expand]=useState(false)
  const today=key(new Date())
  const choose=d=>{setDay(d);show(null)}
  const start=cursor&&monday(cursor.slice(0,8)+'01')
  const year=cursor?.slice(0,4)
  const step=months?12:1
  return <>
    <button type="button" data-glass-host={children?undefined:""} className={children?'date-pick':'picker-value'} disabled={disabled}
      aria-label={(children?'Go to date':'Date')+', '+pretty(day)} aria-haspopup="dialog" aria-expanded={!!cursor}
      onClick={()=>{expand(false);show(day)}}>{!children&&<GlassLayer surface="hybrid" swell={false}/>}{children||<>{pretty(day,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}<ChevronDown size={16}/></>}</button>
    {cursor&&<Popup name="Choose date" close={()=>show(null)}>
      <div className="month-nav">
        <button type="button" aria-label={months?'Previous year':'Previous month'} disabled={year==='1000'&&(months||cursor.slice(5,7)==='01')} onClick={()=>show(month(cursor,-step))}><ChevronLeft/></button>
        <button type="button" aria-expanded={months} onClick={()=>expand(!months)}>{months?year:pretty(cursor,{month:'long',year:'numeric'})}<ChevronDown size={16}/></button>
        <button type="button" aria-label={months?'Next year':'Next month'} disabled={year==='9999'&&(months||cursor.slice(5,7)==='12')} onClick={()=>show(month(cursor,step))}><ChevronRight/></button>
      </div>
      {months?<div className="month-options">{range(12).map(i=>{
        const d=year+'-'+pad(i+1)+'-01'
        return <button type="button" key={d} aria-pressed={day.slice(0,7)===d.slice(0,7)} onClick={()=>{show(d);expand(false)}}>{pretty(d,{month:'short'})}</button>
      })}</div>:<div className="grid-month">
        {range(7).map(i=><small key={i}>{weekdays[(i+1)%7]}</small>)}
        {range(42).map(i=>{
          const d=shift(start,i)
          return d.length!==10||d<'1000-01-01'?<span key={i}/>:<button type="button" key={d} aria-label={pretty(d)} aria-pressed={day===d}
            className={(cursor.slice(0,7)!==d.slice(0,7)?'muted ':'')+(d===today?'current':'')} onClick={()=>choose(d)}>{date(d).getDate()}</button>
        })}
      </div>}
      <button type="button" className="pick-today" onClick={()=>choose(today)}>Today</button>
    </Popup>}
  </>
}

// Two rows of padding keep the first and last values reachable at the centre.
function Wheel({label,values,index,set}){
  const el=useRef()

  function jump(i){
    const next=Math.max(0,Math.min(values.length-1,i))
    el.current.scrollTop=next*44
    set(next)
  }
  return <div className="picker-wheel" data-index={index} role="spinbutton" tabIndex={0} ref={el}
    aria-label={label} aria-valuemin={+values[0]} aria-valuemax={+values.at(-1)} aria-valuenow={+values[index]}
    onKeyDown={e=>{
      const target={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:values.length-1}[e.key]
      if(target!=null){e.preventDefault();jump(target)}
    }}
    onScroll={e=>set(Math.min(values.length-1,Math.max(0,Math.round(e.currentTarget.scrollTop/44))))}>
    {values.map((v,i)=><div key={v} className={i===index?'chosen':''} onClick={()=>jump(i)}>{v}</div>)}
  </div>
}

export function TimeField({label,value,full,onChange}){
  const [draft,update]=useState(null)
  const h=Math.floor(draft/60),m=draft%60
  return <div className="picker-field">{label}
    <button type="button" className="picker-value" aria-label={label+', '+clock(value,full)} aria-haspopup="dialog" aria-expanded={draft!==null} onClick={()=>update(value)} data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/>{clock(value,full)}<ChevronDown size={16}/></button>
    {draft!==null&&<Popup name={label} close={()=>update(null)}>
      <div className="time-wheels">
        <Wheel label="Hour" values={range(full?24:12).map(i=>pad(full?i:i+1))} index={full?h:(h+11)%12}
          set={i=>update(t=>(full?i:(i+1)%12+(t>=720?12:0))*60+t%60)}/>
        <b>:</b>
        <Wheel label="Minute" values={range(60).map(pad)} index={m} set={i=>update(t=>t-t%60+i)}/>
        {!full&&<div className="period">{['AM','PM'].map((v,i)=><button type="button" key={v} aria-pressed={Math.floor(h/12)===i} onClick={()=>update(t=>t%720+i*720)}>{v}</button>)}</div>}
      </div>
      <button type="button" className="primary" onClick={() =>{onChange(draft);update(null)}} data-glass-host=""><GlassLayer material="tinted" swell={false} flash={0.14}/>Set {clock(draft,full)}</button>
    </Popup>}
  </div>
}

export function Filter({value,set}){
  const [open,show]=useState(false)
  return <>
    <button type="button" className="filter" aria-label={'Filter tasks, '+value} aria-haspopup="dialog" aria-expanded={open} onClick={()=>show(true)} data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/>{value}<ChevronDown size={15}/></button>
    {open&&<Popup name="Filter tasks" close={()=>show(false)}>
      {['All','Remaining','Completed'].map(v=><button type="button" className="filter-option" key={v} aria-pressed={v===value} onClick={()=>{set(v);show(false)}}>{v}{v===value&&<Check size={18}/>}</button>)}
    </Popup>}
  </>
}
