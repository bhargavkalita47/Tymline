import {useState,useRef,useEffect} from 'react'
import {BookOpen, Footprints, Droplets, Moon, Dumbbell, PenTool, Utensils, Crosshair, Star, Coffee, BriefcaseBusiness, Laptop, Car, CircleCheck, Heart, Music, Check, Plus, Circle, RotateCcw, Undo2, ListFilter, Repeat2, AlarmClock, Clock3, ChevronLeft, ChevronRight, ChevronDown, NotebookPen, CalendarDays, X, Move, Maximize2, ArrowUpRight, Sun, Sunrise, Sunset} from 'lucide-react'
import {date,shift,month,range,pad,monday,pretty,clock,weekdays,plan,total,duration,colors,change,markDate,sharedTime} from './model.mjs'

export const icons={walk:Footprints,focus:Crosshair,eat:Utensils,pen:PenTool,gym:Dumbbell,moon:Moon,book:BookOpen,water:Droplets,work:BriefcaseBusiness,coffee:Coffee,study:Laptop,heart:Heart,music:Music,car:Car,star:Star,task:CircleCheck}
export function TaskIcon({task:t,size=21}){
  const Icon=icons[t.icon]
  return <span className="task-icon" style={{'--color':colors[t.color]}}><Icon size={size}/></span>
}

export function DateInput({day,setDay,children}){
  return <label className="date-pick">{children}<input type="date" aria-label="Go to date" min="1000-01-01" max="9999-12-31" value={day} onChange={e=>{if(e.target.value && e.target.validity.valid)setDay(e.target.value)}}/></label>
}
export function Week({day,today,setDay}){
  return <div className="week">
    <button className="round" aria-label="Previous week" onClick={()=>setDay(shift(day,-7))}><ChevronLeft/></button>
    {range(7).map(i=>{
      const d=shift(monday(day),i)
      return <button aria-label={pretty(d)} aria-pressed={d===day} key={d} className={'day '+(d===today?'current':'')} onClick={()=>setDay(d)}>
        <small>{weekdays[date(d).getDay()]}</small><b>{date(d).getDate()}</b>
      </button>
    })}
    <button className="round" aria-label="Next week" onClick={()=>setDay(shift(day,7))}><ChevronRight/></button>
  </div>
}

const point=(m,r)=>[180+Math.sin(m*Math.PI/720)*r,180-Math.cos(m*Math.PI/720)*r]
const arc=(a,b,r)=>'M'+point(a,r).join(' ')+' A '+r+' '+r+' 0 '+(b-a>720?1:0)+' 1 '+point(b,r).join(' ')
const ticks=range(144).map(i=>{
  const [x,y]=point(i*10,110)
  const [a,b]=point(i*10,i%6===0?100:i%3===0?104:106.5)
  return <line key={i} x1={x} y1={y} x2={a} y2={b} stroke={i%6===0?'#85868f':'#414349'} strokeWidth={i%6===0?1.5:1}/>
})
const labels=range(8).map(i=>{
  const [x,y]=point(i*180,169)
  return <text key={i} x={x} y={y+4.5} textAnchor="middle" fill="#a8a9b2" fontSize="13" fontWeight="540">{pad(i*3)}</text>
})
const angle=(e,svg)=>{
  const r=svg.getBoundingClientRect()
  return (Math.atan2(e.clientX-r.x-r.width/2,r.y+r.height/2-e.clientY)*720/Math.PI+1440)%1440
}

export function Dial({tasks,day,today,now,state,edit,save,toast}){
  const [selected,select]=useState(null)
  const [demo,preview]=useState(null)
  const [overlap,setOverlap]=useState([])
  const drag=useRef(), svg=useRef()
  useEffect(()=>{select(null);setOverlap([]);preview(null);drag.current=null},[day])
  const blocks=tasks.filter(t=>t.time!=null).map(t=>demo?.id===t.id?demo:t)
  const focus=blocks.find(t=>t.id===selected)
  const time=now.getHours()*60+now.getMinutes()
  const [x,y]=point(time,135)
  const stats=total(tasks)
  const full=state.prefs.full
  const dialTime=clock(time,full).split(' ')
  function down(e,t,edge){
    if(e.button!==0)return
    e.preventDefault()
    svg.current.setPointerCapture(e.pointerId)
    drag.current={t,edge,start:angle(e,svg.current),x:e.clientX,y:e.clientY}
    setOverlap([])
    select(t.id)
  }
  function move(e){
    const d=drag.current
    if(!d||Math.hypot(d.x-e.clientX,d.y-e.clientY)<6)return
    let delta=5*Math.round((((angle(e,svg.current)-d.start+2160)%1440)-720)/5)
    const {t,edge}=d
    const end=t.time+t.len
    const a=edge==='end'?t.time:Math.max(0,Math.min(edge==='start'?end-5:1440-t.len,t.time+delta))
    const b=edge==='start'?end:edge==='end'?Math.max(a+5,Math.min(1440,end+delta)):a+t.len
    d.pending={...t,time:a,len:b-a}
    preview(d.pending)
  }
  function up(){
    const d=drag.current
    drag.current=null
    preview(null)
    if(!d?.pending || (d.pending.time===d.t.time && d.pending.len===d.t.len))return
    const t=d.pending
    save(change(state,day,d.t,{...t,from:day,days:[]}))
    select(null)
    toast('Time updated for this day')
  }
  const DayIcon=time<360||time>=1140?Moon:time<600?Sunrise:time>990?Sunset:Sun
  return <div className="dial-area">
    <div className="dial">
      <svg viewBox="0 0 360 360" ref={svg} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{drag.current=null;preview(null)}} aria-label="24 hour schedule">
        <defs>{colors.map((color,i)=><linearGradient key={i} id={'grad'+i} gradientUnits="userSpaceOnUse" x1="0" y1="340" x2="300" y2="40"><stop stopColor={color} stopOpacity=".78"/><stop offset="80%" stopColor={color}/></linearGradient>)}</defs>
        {labels}{ticks}
        <circle cx="180" cy="180" r="135" fill="none" stroke="#27282f" strokeWidth="34"/>
        {range(24).map(i=><path key={i} d={arc(i*60,i*60+0.8,135)} strokeWidth="33" fill="none" stroke="#15161b"/>)}
        {Array.from(new Set(blocks.flatMap(t=>[t.time,t.time+t.len]))).sort((a,b)=>a-b).map((a,i,edges)=>{
          const b=edges[i+1]
          if(b==null||b<=a)return null
          const active=blocks.filter(t=>t.time<b&&t.time+t.len>a)
          if(!active.length)return null
          const rgb=active.map(t=>colors[t.color]).map(c=>c.match(/^#([0-9a-f]{6})$/i)?.[1])
          const blended=rgb.every(Boolean)?'#'+[0,2,4].map(k=>Math.round(rgb.reduce((sum,c)=>sum+parseInt(c.slice(k,k+2),16),0)/rgb.length).toString(16).padStart(2,'0')).join(''):colors[active[0].color]
          const choose=()=>{select(null);setOverlap(active.map(t=>t.id))}
          return <g key={a} className="arc" role="button" tabIndex="0" aria-label={active.map(t=>t.title).join(', ')} onPointerDown={e=>active.length===1?down(e,active[0]):choose()} onKeyDown={e=>{if(e.key==='Enter')active.length===1?edit(active[0]):choose()}}>
            <path d={arc(a,Math.min(b,a+1439.99),135)} stroke={blended} strokeWidth="34" fill="none"/>
            <path d={arc(a,Math.min(b,a+1439.99),135)} stroke="transparent" strokeWidth="43" fill="none"/>
          </g>
        })}
        {day===today&&!focus&&<g pointerEvents="none"><circle cx={x} cy={y} r="9" fill="#fff" stroke="#101014" strokeWidth="3"/><circle cx={x} cy={y} r="3" fill="#16171d"/></g>}
        {focus&&['start','end'].map((edge,i)=>{
          const [a,b]=point(focus.time+i*focus.len,i?147:122)
          return <g key={edge} className="arc" onPointerDown={e=>down(e,focus,edge)}>
            <circle cx={a} cy={b} r="17" fill="transparent"/><circle cx={a} cy={b} r="7" fill="#fff" stroke="#101014" strokeWidth="2.5"/>
          </g>
        })}
      </svg>
      {focus?<button className="hub selected" onClick={()=>edit(focus)}>
        <span style={{color:colors[focus.color]}}>{clock(focus.time,full)}</span>
        <strong>{focus.title}</strong><small>{duration(focus.len)} · Edit</small>
      </button>:<div className="hub">
        {day===today?<><DayIcon size={23} className="day-icon"/><div className="clock">{dialTime[0]}<small>{dialTime[1]}</small></div></>:<><CalendarDays size={22} className="day-icon"/><div className="clock other">{pretty(day,{month:'short',day:'numeric'})}</div></>}
        <span className="count">{stats.done} of {stats.count} done</span>
        <div className="mini-meter">{range(Math.min(16,stats.count)).map(i=><i key={i} style={{background:i<Math.round(stats.pct*Math.min(16,stats.count)/100)?'var(--lime)':''}}/>)}</div>
      </div>}
    </div>
    {overlap.length>0&&<div className="summary" style={{flexWrap:"wrap"}}>{blocks.filter(t=>overlap.includes(t.id)).map(t=><button key={t.id} onClick={()=>{setOverlap([]);select(t.id)}} style={{color:colors[t.color]}}>{t.title}</button>)}<button onClick={()=>setOverlap([])}>Close</button></div>}
    {focus?<button className="hint" onClick={()=>select(null)}><X size={15}/> Drag to move or resize · Close</button>:
      <div className="summary"><span><Clock3/>{duration(stats.duration)} planned</span><i/><span><CircleCheck/>{stats.count-stats.done} left</span></div>}
  </div>
}

function TaskRow({t,mark,edit,full,timer,day,today}){
  const ref=useRef(null),[offset,setOffset]=useState(0)
  const click=useRef(0)
  const timed=t.time!=null
  const [time,period]=timed?clock(t.time,full).split(' '):[]
  const progress=t.unit==='check'?'':t.value+'/'+t.goal+(t.unit==='minutes'?' min':' times')
  const meta=[timed?duration(t.len):'',progress].filter(Boolean).join(' · ')
  const color=colors[t.color]
  function pointerDown(e){
    if(e.button!==0)return
    ref.current={x:e.clientX,y:e.clientY,id:e.pointerId}
  }
  function pointerMove(e){
    const start=ref.current
    if(!start||start.id!==e.pointerId)return
    const dx=e.clientX-start.x,dy=e.clientY-start.y
    if(!start.swiping){
      if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){ref.current=null;return}
      if(Math.abs(dx)<8)return
      start.swiping=true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    start.dx=dx
    setOffset(Math.sign(dx)*Math.min(114,Math.abs(dx)))
  }
  function pointerUp(e){
    const s=ref.current
    if(!s)return
    if(s.swiping){
      click.current=Date.now()+350
      if(Math.abs(s.dx)>=66)mark(t,s.dx>0)
    }
    ref.current=null
    setOffset(0)
  }
  return <div className={'task-row '+(timed?'timed ':'')+(t.done?'done':'')} style={{'--color':color}}>
    {timed&&<><time>{time}<small>{period}</small></time><div className="rail"><i/></div></>}
    <div className={'swipe '+(offset<0?'undo':'')} onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={pointerUp} onPointerCancel={()=>{ref.current=null;setOffset(0)}}
      onClickCapture={e=>{if(Date.now()<click.current){e.preventDefault();e.stopPropagation()}}}>
      {offset!==0&&<span className="swipe-bg">{offset>0?<><Check size={17}/>Done</>:<><Undo2 size={17}/>Undo</>}</span>}
      <div className="task-card" style={{transform:'translateX('+offset+'px)',transition:offset?'none':undefined}}>
        <button className="task-main" onClick={()=>edit(t)}><TaskIcon task={t}/>
          <span><strong>{t.title}</strong>
          {(meta||t.days.length>0||t.notes)&&<small>{timer?.id===t.id&&timer.day===day?<AlarmClock size={14}/>:null}{meta}
            {!!t.days.length&&<Repeat2 size={13} aria-label="Repeating"/>}{t.notes&&<NotebookPen size={13}/>}</small>}</span>
        </button>
        <button className="tick" onClick={()=>mark(t,!t.done)} aria-label={(t.done?'Mark undone: ':'Mark done: ')+t.title} aria-pressed={t.done}>
          <span>{t.done&&<Check size={16} strokeWidth={3}/>}</span>
        </button>
      </div>
    </div>
  </div>
}
export function Timeline(props){
  const {tasks,add}=props
  const [filter,setFilter]=useState('All tasks')
  const items=tasks.filter(t=>filter==='All tasks'||(filter==='Completed'?t.done:!t.done))
  const rows=timed=>items.filter(t=>(t.time!=null)===timed).map(t=><TaskRow key={t.id} t={t} {...props}/>)
  const flexible=rows(false)
  return <section className="timeline">
    <div className="section-title"><h2>Timeline</h2>
      <label className="filter">{filter}<ChevronDown size={15}/><select aria-label="Filter tasks" value={filter} onChange={e=>setFilter(e.target.value)}>
        {['All tasks','Remaining','Completed'].map(v=><option key={v}>{v}</option>)}</select></label></div>
    {rows(true)}
    {flexible.length>0&&<><h3 className="anytime">Anytime</h3>{flexible}</>}
    {!items.length&&<div className="empty"><CircleCheck/><h3>{tasks.length?'No '+filter.toLowerCase()+' tasks':'A clear day'}</h3>
      {tasks.length?<button onClick={()=>setFilter('All tasks')}>Show all tasks</button>:<button onClick={()=>add(false)}>Plan your day</button>}</div>}
    {!!items.length&&<button className="add-line" onClick={()=>add(true)}><Plus size={18}/>Add anytime task</button>}
  </section>
}
export function Calendar({state,save,day,today,setDay,goto,note,children}){
  const start=monday(day.slice(0,8)+'01')
  return <div className="columns calendar">
    <section className="calendar-box">
      <div className="section-title">
        <DateInput day={day} setDay={setDay}><h2>{pretty(day,{month:'long',year:'numeric'})}</h2><ChevronDown size={17}/></DateInput>
        <div className="row"><button aria-label="Previous month" className="round" onClick={()=>setDay(month(day,-1))}><ChevronLeft/></button>
        <button aria-label="Next month" className="round" onClick={()=>setDay(month(day,1))}><ChevronRight/></button></div>
      </div>
      <div className="grid-month">
        {range(7).map(i=><small key={i}>{weekdays[(i+1)%7]}</small>)}
        {range(42).map(i=>{
          const d=shift(start,i),planned=plan(state,d),journal=state.notes.some(n=>n.day===d)
          return <button key={d} className={(day.slice(0,7)!==d.slice(0,7)?'muted ':'')+(d===today?'current':'')} aria-pressed={day===d} aria-label={pretty(d)} onClick={()=>setDay(d)}>
            {state.marked?.[d]&&<Star className="date-star" fill="currentColor" size={10}/>}{date(d).getDate()}<span className="dots">{planned.length>0&&(planned.every(t=>t.done)?<Check size={12}/>:Array.from(new Set(planned.map(t=>t.color))).slice(0,3).map(c=><i key={c} style={{background:colors[c]}}/>))}
            {journal&&<i className="entry"/>}</span></button>
        })}
      </div>
      <div className="section-title day-chosen"><button onClick={()=>goto('day')}>{pretty(day,{weekday:'short',day:'numeric',month:'short'})} <ArrowUpRight size={16}/></button>
      <button className="mark-date" onClick={()=>save(markDate(state,day))} aria-pressed={!!state.marked?.[day]} aria-label={state.marked?.[day]?'Unmark day':'Mark day'}><Star fill={state.marked?.[day]?'currentColor':'none'} size={17}/>{state.marked?.[day]?'Marked':'Mark'}</button>
      <button onClick={note}><NotebookPen size={17}/> Journal</button></div>
    </section>{children}
  </div>
}
