import {RingKey} from './pieces'
import {Bell} from 'lucide-react'
import {Card,Finish,Button,Checkbox} from './components/liquid-glass/finish'
import {Marks} from './marks.jsx'
import {Hub} from './recording.jsx'
import {rings,ring,marksOn,allocation,dayRows} from './life.mjs'
import {pulse} from './mobile.mjs'
import {point,sector,adjust,dialTargets,deltaAngle,visibleLayout,changeRings} from './dial.mjs'
import {memo,useState,useRef,useEffect,useLayoutEffect} from 'react'
import {Moon,Star,CircleCheck,Check,Plus,Undo2,Clock3,ChevronLeft,ChevronRight,ChevronDown,NotebookPen,CalendarDays,X,ArrowUpRight,Sun,Sunrise,Sunset} from 'lucide-react'
import {date,shift,month,range,pad,monday,pretty,clock,weekdays,plan,total,duration,colors,change,markDate,overlaps} from './model.mjs'

import {DateInput,Filter,useOutside} from './controls.jsx'
export {DateInput}
export const Week=memo(function Week({day,today,setDay,reset}){
  const strip=useRef()
  useLayoutEffect(()=>{
    const el=strip.current
    let step,last=45,timer,touch=false
    const center=()=>{
      clearTimeout(timer)
      el.children[last]?.classList.remove('in-focus')
      el.children[45].classList.add('in-focus')
      step=el.children[45].getBoundingClientRect().width
      last=45
      el.scrollLeft=42*step
    }
    const settle=()=>{
      if(touch||!step)return
      clearTimeout(timer)
      const offset=Math.round(el.scrollLeft/step)-42
      if(offset)setDay(shift(day,offset))
    }
    const defer=()=>{clearTimeout(timer);timer=setTimeout(settle,125)}
    const scroll=()=>{
      if(!step)return
      const current=Math.max(0,Math.min(90,Math.round(el.scrollLeft/step)+3))
      if(last!==current){
        el.children[last].classList.remove('in-focus')
        el.children[current].classList.add('in-focus')
        last=current
        pulse(2)
      }
      defer()
    }
    const start=()=>{touch=true;clearTimeout(timer)}
    const end=()=>{touch=false;defer()}
    center()
    const events={scroll,scrollend:settle,touchstart:start,touchend:end,touchcancel:end}
    for(const [event,fn] of Object.entries(events))el.addEventListener(event,fn,{passive:true})
    const observer=new ResizeObserver(()=>{if(Math.abs(el.children[45].getBoundingClientRect().width-step)>.01)center()})
    observer.observe(el)
    return ()=>{
      clearTimeout(timer)
      el.children[last]?.classList.remove('in-focus')
      observer.disconnect()
      for(const [event,fn] of Object.entries(events))el.removeEventListener(event,fn)
    }
  },[day,reset,setDay])
  return <div className="week">
    <button className="round" aria-label="Previous week" onClick={()=>setDay(shift(day,-7))}><ChevronLeft/></button>
    <div className="date-window"><span className="week-focus" aria-hidden="true" data-glass-host=""><Finish tinted/></span><div className="date-strip" ref={strip}>{range(91).map(i=>{
      const d=shift(day,i-45)
      return <button aria-label={pretty(d)} aria-pressed={d===day} key={i} className={'day '+(d===today?'current':'')} onClick={()=>setDay(d)}>
        <small>{weekdays[date(d).getDay()]}</small><b>{date(d).getDate()}</b>
      </button>
    })}</div></div>
    <button className="round" aria-label="Next week" onClick={()=>setDay(shift(day,7))}><ChevronRight/></button>
  </div>
})
const arc=(a,b,r)=>'M'+point(a,r).join(' ')+' A '+r+' '+r+' 0 '+(b-a>720?1:0)+' 1 '+point(b,r).join(' ')
const ticks=range(144).map(i=>{
  const [x,y]=point(i*10,96)
  const [a,b]=point(i*10,i%6===0?88:i%3===0?91:93)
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

export function Dial({tasks,day,today,now,state,edit,save,toast,open,covered}){
  const [selected,select]=useState(null)
  const [demo,preview]=useState(null)
  const drag=useRef(), svg=useRef()
  const [diameter,setDiameter]=useState(360)
  useLayoutEffect(()=>{
    const el=svg.current
    const resize=()=>{if(el.clientWidth)setDiameter(el.clientWidth)}
    const observer=new ResizeObserver(resize)
    observer.observe(el)
    resize()
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{select(null);preview(null);drag.current=null},[day])
  const layout=visibleLayout(state.prefs.hidden)
  const width=layout[0].width
  const radius=t=>layout.find(v=>v.id===ring(t)).r
  tasks=tasks.filter(t=>layout.some(v=>v.id===ring(t)))
  const blocks=tasks.filter(t=>t.time!=null).map(t=>demo?.id===t.id?demo:t)
  const focus=blocks.find(t=>t.id===selected)
  const zones=focus&&!focus.actual?dialTargets(focus,radius(focus),diameter):null
  useOutside(!!focus,'.dial .arc,.dial .hub,.dial-area .hint',()=>{if(!drag.current)select(null)})
  const time=now.getHours()*60+now.getMinutes()
  const [x,y]=point(time,96),[x2,y2]=point(time,155)
  const planned=tasks.filter(t=>!t.actual)
  const stats=total(planned)
  stats.duration=allocation(planned).total
  const full=state.prefs.full
  const dialTime=clock(time,full).split(' ')
  function commit(t,next){
    if(t.actual)return
    if(t.time===next.time&&t.len===next.len)return
    if(t.days.length){
      const updated=change(state,day,t,{...next,from:day,days:[]})
      save(updated)
      select(updated.tasks.at(-1).id)
    }else{
      save(s=>({...s,tasks:s.tasks.map(item=>item.id===t.id?{...item,time:next.time,len:next.len}:item)}))
    }
  }
  function down(e,t,edge){
    if(e.button!==0||drag.current)return
    if(t.actual){if(!t.live)select(t.id);return}
    e.preventDefault()
    svg.current.setPointerCapture(e.pointerId)
    drag.current={t,edge,id:e.pointerId,last:angle(e,svg.current),delta:0,x:e.clientX,y:e.clientY}
    pulse(2)
    select(t.id)
  }
  function move(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    if(!d.pending&&Math.hypot(d.x-e.clientX,d.y-e.clientY)<3)return
    const next=angle(e,svg.current)
    d.delta+=deltaAngle(d.last,next)
    d.last=next
    const prev=d.pending||d.t
    d.pending=adjust(d.t,d.edge,d.delta)
    if(prev.time!==d.pending.time||prev.len!==d.pending.len)pulse(2)
    if(prev.time!==d.pending.time||prev.len!==d.pending.len)preview(d.pending)
  }
  function finish(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    drag.current=null
    preview(null)
    if(e.type==='pointerup'&&d.pending){commit(d.t,d.pending);pulse(1)}
  }
  const DayIcon=time<360||time>=1140?Moon:time<600?Sunrise:time>990?Sunset:Sun
  const content=<>
        {day===today?<><DayIcon size={23} className="day-icon"/><div className="clock">{dialTime[0]}<small>{dialTime[1]}</small></div></>:<><CalendarDays size={22} className="day-icon"/><div className="clock other">{pretty(day,{month:'short',day:'numeric'})}</div></>}
        {stats.count>0?<><span className="count">{stats.done} of {stats.count} done</span>
        <div className="mini-meter">{range(Math.min(16,stats.count)).map(i=><i key={i} style={{background:i<Math.round(stats.pct*Math.min(16,stats.count)/100)?'var(--accent)':''}}/>)}</div></>:planned.length>0?<span className="count">{planned.length} {planned.length===1?'plan':'plans'}</span>:null}
  </>
  return <div className="dial-area">
    <div className="dial" data-glass-skip={covered?'':undefined}>
      <svg viewBox="0 0 360 360" ref={svg} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} aria-label="24 hour schedule">
        <defs>{colors.map((color,i)=><linearGradient key={i} id={'grad'+i} gradientUnits="userSpaceOnUse" x1="0" y1="340" x2="300" y2="40"><stop stopColor={color} stopOpacity=".78"/><stop offset="80%" stopColor={color}/></linearGradient>)}</defs>
        {labels}{ticks}
        {layout.map(({id,r})=><g key={id} aria-label={rings[id]} data-ring={id}>
          <circle cx="180" cy="180" r={r} fill="none" stroke="#27282f" strokeWidth={width}/>
          <circle cx="180" cy="180" r={r} fill="none" stroke="#15161b" strokeWidth={width} pathLength="1440" strokeDasharray=".8 59.2"/>
        </g>)}
        {/* Expanded targets go behind every exact segment so neighbours remain selectable. */}
        {blocks.map(t=>{
          const r=radius(t),hit=dialTargets(t,r,diameter)
          return <path key={'hit'+t.id} className="arc" aria-hidden="true"
            d={arc(hit.hitStart,Math.min(hit.hitEnd,hit.hitStart+1439.9),r)}
            stroke="transparent" strokeWidth={width+3} fill="none" onPointerDown={e=>down(e,t)}/>
        })}
        {blocks.map(t=>{
          return <g key={t.id} className="arc" style={{opacity:focus&&focus.id!==t.id?.45:1}} onPointerDown={e=>down(e,t)} onKeyDown={e=>{if(e.key==='Enter')edit(t)}} role="button" tabIndex="0" aria-label={t.title+' at '+clock(Math.floor(t.time),full)}>
            <path d={sector(t.time,Math.min(t.len,1440-t.time),radius(t),width)} fill={'url(#grad'+t.color+')'}/>
          </g>
        })}
        {layout.map(({id:i,r})=>overlaps(blocks.filter(t=>ring(t)===i)).map(({start,end,color})=>
          <path key={start} d={arc(start,Math.min(start+1439.99,end),r)}
            stroke={color} strokeWidth={width} fill="none" pointerEvents="none"/>
        ))}
        {day===today&&<g pointerEvents="none" aria-label="Current time">
          <line x1={x} y1={y} x2={x2} y2={y2} stroke="#101014" strokeWidth="6" strokeLinecap="round"/>
          <line x1={x} y1={y} x2={x2} y2={y2} stroke="white" strokeWidth="3" strokeLinecap="round"/>
        </g>}
        {blocks.filter(t=>t.actual&&(t.live||t.len<6)).map(t=>{
          const [cx,cy]=point(t.time+(t.live?t.len:t.len/2),radius(t))
          return <circle key={'point'+t.id} cx={cx} cy={cy} r="3.5" fill={colors[t.color]} pointerEvents="none"/>
        })}
        {zones&&['start','end'].map((edge,i)=>{
          const boundary=focus.time+i*focus.len
          const offset=zones[edge]-boundary
          const [a,b]=point(zones[edge],radius(focus))
          return <g key={edge} className="arc" aria-label={i?'Resize end':'Resize start'} onPointerDown={e=>down(e,focus,edge)}>
            {!!offset&&<path d={arc(Math.min(boundary,boundary+offset),Math.max(boundary,boundary+offset),radius(focus))} stroke="#fff" strokeWidth="2" fill="none" pointerEvents="none"/>}
            <circle cx={a} cy={b} r={zones.handleRadius} fill="transparent"/><circle cx={a} cy={b} r="9" fill="#fff" stroke="#101014" strokeWidth="2.5"/>
          </g>
        })}
        {zones&&zones.spread>0&&<circle className="arc" aria-label="Move time without resizing"
          cx={point(zones.mid,radius(focus))[0]} cy={point(zones.mid,radius(focus))[1]}
          r={zones.moveRadius} fill="transparent" onPointerDown={e=>down(e,focus)}/>}
      </svg>
      {focus?<button className="hub selected" onClick={()=>edit(focus)}>
        <span style={{color:colors[focus.color]}}>{clock(Math.floor(focus.time),full)}</span>
        <strong>{focus.title}</strong><small>{duration(Math.round(focus.len))} · {drag.current?.pending?(drag.current.edge?'Resizing':'Moving'):'Edit'}</small>
      </button>:day===today?<Hub {...{state,save,toast}}>{content}</Hub>:<div className="hub">{content}
      </div>}
    </div>
    <div className="key-row">
      {layout.map(({id})=><button key={id} aria-label={['Add time block to outer ring','Add task to middle ring','How to record on the inner ring'][id]} onClick={()=>{
        if(id===2)toast(day!==today?'Go to today and tap the time to record':state.running?'Tap Stop in the centre to finish':'Inner ring · Tap the time, then Start activity')
        else open(id===0?'block':'new')
      }}><RingKey index={id}/>{['Blocks','Tasks','Recorded'][id]}</button>)}
    </div>
    {focus?<div className="hint">{!focus.actual&&<span>Drag to move · White dots resize</span>}<button onClick={()=>select(null)} aria-label="Close selection"><X size={16}/> Close</button></div>:
      day===today&&!state.running&&!state.activities?.length&&!planned.length?<div className="summary"><span>Tap the time to record on the inner ring</span></div>:
      planned.length>0&&<div className="summary">
        {stats.duration>0&&<span><Clock3/>{duration(stats.duration)} planned</span>}
        {stats.duration>0&&stats.count>0&&<i/>}
        {stats.count>0&&<span><CircleCheck/>{stats.count===stats.done?'All done':(stats.count-stats.done)+' left'}</span>}
      </div>}
  </div>
}

const TaskRow=memo(function TaskRow({t,mark,edit,full}){
  const ref=useRef(null),[offset,setOffset]=useState(0)
  const click=useRef(0)
  const timed=t.time!=null
  const [time,period]=timed?clock(Math.floor(t.time),full).split(' '):[]
  const meta=[t.actual?t.live?'Recording':'Recorded':t.major?'Outer · Block':t.event?'Middle · Event':timed?'Middle · Task':'',timed?(t.len<1?Math.floor(t.len*60)+'s':duration(Math.round(t.len))):''].filter(Boolean).join(' · ')
  const color=colors[t.color]
  function pointerDown(e){
    if(t.event||e.button!==0||e.target.closest(".complete-task"))return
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
      <Card className="task-card" style={{transform:'translateX('+offset+'px)',transition:offset?'none':undefined}}>
        <button className="task-main" onClick={()=>edit(t)}><i className="color-bar"/>
          <span><strong>{t.title}</strong>
          {(meta||t.notify)&&<small>{meta}{t.notify&&!t.done&&<span className="bell"><Bell size={13} aria-label="Notification enabled"/>{!timed&&clock(t.notifyTime??540,full)}</span>}</small>}</span>
        </button>
        {!t.event&&<div className="complete-task"><Checkbox theme="dark" label={'Complete '+t.title} shape="circle" color="#488aff" checked={!!t.done} onChange={on=>mark(t,on)}/></div>}
      </Card>
    </div>
  </div>
})
export function Timeline(props){
  const {tasks,add,state,save,filter,setFilter,calendar}=props
  const layout=visibleLayout(calendar?[]:state.prefs.hidden)
  const hidden=[0,1,2].filter(i=>!layout.some(v=>v.id===i))
  const items=tasks.filter(t=>t.time===null||!hidden.includes(ring(t)))
  const updateRings=hidden=>save(s=>({...s,prefs:{...s.prefs,hidden}}))
  function byStatus(value){
    if(value!=='All'&&hidden.includes(1))updateRings(hidden.filter(i=>i!==1))
    setFilter(value)
  }
  const rows=timed=>items.filter(t=>(t.time!=null)===timed).map(t=><TaskRow key={t.id} t={t} mark={props.mark} edit={props.edit} full={props.full}/>)
  const flexible=rows(false)
  const reminders=marksOn(state,props.day)
  return <section className="timeline">
    {!calendar&&reminders.length>0&&<div className="day-reminders"><Marks {...props} monthly={false}/></div>}
    {calendar?!tasks.length&&!reminders.length&&<Button className="calendar-empty" onClick={()=>props.open('choose')}><Plus size={16}/>Add your first plan for this day</Button>:
    <div className="section-title"><h2>Timeline</h2>
      <Filter value={filter} set={byStatus} hidden={hidden} toggle={i=>{setFilter('All');updateRings(changeRings(hidden,i))}}/></div>}
    {rows(true)}
    {flexible.length>0&&<><h3 className="anytime">Anytime</h3>{flexible}</>}
    {!items.length&&(!calendar||filter!=='All'||tasks.length>0)&&<Card className="empty"><CircleCheck/><h3>{filter!=='All'?filter==='Completed'?'No completed tasks':'No tasks left':tasks.length?'No items in these rings':reminders.length?'No tasks scheduled':'Nothing planned'}</h3>
      {tasks.length||filter!=='All'?<button onClick={()=>{setFilter('All');save({...state,prefs:{...state.prefs,hidden:[]}})}}>Show all tasks</button>:!calendar&&<Button onClick={()=>props.open('choose')}>Add your first plan</Button>}</Card>}
    {!calendar&&!!items.length&&<button className="add-line" onClick={()=>add(true)}><Plus size={18}/>Add a task without a time</button>}
  </section>
}
const codes=[
  ['plan','Schedule','#7cb5ff'],['due','Bills','#ffb575'],['mark','Reminders','#d3abff'],['note','Journal','#61e2c4']
]
function signals(state,d){
  const rows=dayRows(state,d), marks=marksOn(state,d)
  const entries=state.notes.filter(n=>n.day===d).length
  const bills=marks.filter(e=>e.payment)
  const other=marks.length-bills.length+(state.marked?.[d]?1:0)
  return {rows,marks,bills,entries,counts:[rows.length,bills.length,other,entries]}
}
export function Calendar({open,state,save,day,today,setDay,goto,note,children}){
  const first=day.slice(0,8)+'01',start=monday(first)
  const end=month(first,1)
  const count=Math.ceil((Date.parse(end)-Date.parse(start))/604800000)*7
  const {rows,bills,entries,counts}=signals(state,day)
  const {done,count:tasks}=total(rows)
  const recorded=rows.filter(t=>t.actual).length,planned=rows.length-recorded
  const summary=[
    planned?(planned===1?'1 plan':planned+' plans'):'',
    recorded?recorded+(recorded===1?' recording':' recordings'):'',
    tasks?done+'/'+tasks+' done':'',
    bills.length?bills.every(e=>e.paid[day])?'Bills paid':bills.filter(e=>!e.paid[day]).length+' unpaid':'',
    counts[2]?counts[2]+(counts[2]===1?' reminder':' reminders'):''
  ].filter(Boolean).join(' · ')
  return <div className="columns calendar">
    <Card className="calendar-box">
      <div className="section-title">
        <DateInput day={day} setDay={setDay}><h2>{pretty(day,{month:'long',year:'numeric'})}</h2><ChevronDown size={16}/></DateInput>
        <div className="row">{[-1,1].map(n=><Button key={n} aria-label={n<0?'Previous month':'Next month'} className="round cap" onClick={()=>setDay(month(day,n))}>{n<0?<ChevronLeft/>:<ChevronRight/>}</Button>)}</div>
      </div>
      <div className="grid-month">
        {range(7).map(i=><small key={i}>{weekdays[(i+1)%7]}</small>)}
        {range(count).map(i=>{
          const d=shift(start,i),{counts}=signals(state,d)
          const info=codes.flatMap(([,name],j)=>counts[j]?[name+' '+counts[j]]:[])
          return <button key={d} className={(d<first||d>=end?'muted ':'')+(d===today?'current':'')}
            data-glass-host={day===d?"":undefined} aria-current={d===today?'date':undefined} aria-pressed={day===d}
            aria-label={[pretty(d),...info].join(', ')} onClick={()=>setDay(d)}>
            {day===d&&<Finish tinted/>}{date(d).getDate()}<span className="dots">{codes.map(([id,,color],j)=>counts[j]>0&&<i key={id} style={{background:color}}/>)}</span>
          </button>
        })}
      </div>
      <div className="calendar-key">{codes.map(([id,name,color])=><span key={id}><i style={{background:color}}/>{name}</span>)}</div>
    </Card>
    <section className="agenda">
      <div className="section-title">
        <h2>{(day===today?'Today, ':'')+pretty(day,day===today?{day:'numeric',month:'short'}:{weekday:'short',day:'numeric',month:'short'})}</h2>
        <Button size="sm" onClick={()=>open('choose')}><Plus size={15}/>Add</Button>
      </div>
      <small aria-live="polite">{summary||(entries?'Journal only':'Nothing scheduled')}</small>
      <div className="agenda-actions">
        <button onClick={()=>{if(state.prefs.hidden?.length)save(s=>({...s,prefs:{...s.prefs,hidden:[]}}));goto('day')}}><Clock3 size={15}/>View dial</button>
        <button onClick={note}><NotebookPen size={15}/>{entries?'Journal ('+entries+')':'Write note'}</button>
        {state.marked?.[day]&&<button onClick={()=>save(markDate(state,day))}>Remove star</button>}
      </div>
      <Marks {...{state,day,save,today,open,setDay}}/>
      {children}
    </section>
  </div>
}
