import {useBatches} from './batches'
import {Earlier} from './earlier'
import {useMotion} from './motion'
import {useCallback,useMemo} from 'react'
import {RingKey} from './pieces'
import {Bell} from 'lucide-react'
import {Card,Finish,Button,Checkbox} from './components/liquid-glass/finish'
import {Marks,UpcomingPayments} from './marks.jsx'
import {Hub} from './recording.jsx'
import {rings,ring,marksOn,allocation,calendarCounts} from './life.mjs'
import {pulse} from './mobile.mjs'
import {point,sector,adjust,dialTargets,deltaAngle,visibleLayout,changeRings} from './dial.mjs'
import {memo,useState,useRef,useEffect,useLayoutEffect} from 'react'
import {Moon,Star,CircleCheck,Check,Undo2,Clock3,ChevronLeft,ChevronRight,ChevronDown,NotebookPen,CalendarDays,X,Sun,Sunrise,Sunset} from 'lucide-react'
import {elapsedPlan,finishPlan,date,shift,month,range,pad,monday,pretty,clock,weekdays,plan,total,duration,colors,change,markDate,overlaps} from './model.mjs'

import {DateInput,Filter,useOutside} from './controls.jsx'
export {DateInput}
const DateButton=memo(function DateButton({day,selected,current,setDay}){
  const local=date(day)
  return <button aria-label={pretty(day)} aria-pressed={selected} className={'day '+(current?'current':'')} onClick={()=>setDay(day)}>
    <small>{weekdays[local.getDay()]}</small><b>{local.getDate()}</b>
  </button>
})
export const Week=memo(function Week({day,today,setDay,reset}){
  const focusMotion=useMotion(day,'select')
  const strip=useRef()
  useLayoutEffect(()=>{
    const el=strip.current
    let step,last=45,timer,touch=false,interacting=false
    const center=()=>{
      interacting=false
      clearTimeout(timer)
      el.querySelector('.in-focus')?.classList.remove('in-focus')
      el.children[45].classList.add('in-focus')
      step=el.children[45].getBoundingClientRect().width
      last=45
      el.scrollLeft=42*step
    }
    const settle=()=>{
      if(touch||!step||!interacting||!el.clientWidth)return
      clearTimeout(timer)
      const offset=Math.round(el.scrollLeft/step)-42
      if(offset)setDay(shift(day,offset))
    }
    const defer=()=>{clearTimeout(timer);timer=setTimeout(settle,125)}
    const scroll=()=>{
      if(!step)return
      if(!interacting){if(Math.abs(el.scrollLeft-42*step)>step/2)center();return}
      const current=Math.max(0,Math.min(90,Math.round(el.scrollLeft/step)+3))
      if(last!==current){
        el.children[last].classList.remove('in-focus')
        el.children[current].classList.add('in-focus')
        last=current
        pulse(2)
      }
      defer()
    }
    const arm=()=>{interacting=true}
    const start=()=>{arm();touch=true;clearTimeout(timer)}
    const end=()=>{touch=false;defer()}
    center()
    const events={pointerdown:arm,wheel:arm,keydown:arm,scroll,scrollend:settle,touchstart:start,touchend:end,touchcancel:end}
    for(const [event,fn] of Object.entries(events))el.addEventListener(event,fn,{passive:true})
    const observer=new ResizeObserver(()=>{if(Math.abs(el.children[45].getBoundingClientRect().width-step)>.01)center()})
    observer.observe(el)
    return ()=>{
      clearTimeout(timer)
      el.querySelector('.in-focus')?.classList.remove('in-focus')
      observer.disconnect()
      for(const [event,fn] of Object.entries(events))el.removeEventListener(event,fn)
    }
  },[day,reset,setDay])
  return <div className="week">
    <button className="round" aria-label="Previous week" onClick={()=>setDay(shift(day,-7))}><ChevronLeft/></button>
    <div className="date-window"><span ref={focusMotion} className="week-focus" aria-hidden="true" data-glass-host=""><Finish tinted/></span><div className="date-strip" ref={strip}>{range(91).map(i=>{
      const d=shift(day,i-45)
      return <DateButton key={d} day={d} selected={day===d} current={today===d} setDay={setDay}/>
    })}</div></div>
    <button className="round" aria-label="Next week" onClick={()=>setDay(shift(day,7))}><ChevronRight/></button>
  </div>
})
const arc=(a,b,r)=>'M'+point(a,r).join(' ')+' A '+r+' '+r+' 0 '+(b-a>720?1:0)+' 1 '+point(b,r).join(' ')
const gradients=<defs>{colors.map((color,i)=><linearGradient key={i} id={'grad'+i} gradientUnits="userSpaceOnUse" x1="0" y1="340" x2="300" y2="40"><stop stopColor={color} stopOpacity=".78"/><stop offset="80%" stopColor={color}/></linearGradient>)}</defs>
// The 144 static tick marks have just two paints. One path per paint
// preserves each original line and avoids a DOM element per mark.
const ticks=[true,false].map(major=>{
  const d=range(144).filter(i=>(i%6===0)===major).map(i=>{
    const [x,y]=point(i*10,96)
    const [a,b]=point(i*10,major?88:i%3===0?91:93)
    return 'M'+x+','+y+'L'+a+','+b
  }).join(' ')
  return <path key={String(major)} d={d} fill="none" stroke={major?'#85868f':'#414349'} strokeWidth={major?1.5:1}/>
})
const labels=range(8).map(i=>{
  const [x,y]=point(i*180,169)
  return <text key={i} x={x} y={y+4.5} textAnchor="middle" fill="#a8a9b2" fontSize="13" fontWeight="540">{pad(i*3)}</text>
})
const angle=(e,svg)=>{
  const r=svg.getBoundingClientRect()
  return (Math.atan2(e.clientX-r.x-r.width/2,r.y+r.height/2-e.clientY)*720/Math.PI+1440)%1440
}

export function Dial({tasks:allTasks,progress,day,today,now,state,edit,save,toast,open,covered,setFilter}){
  const [selected,select]=useState(null)
  const [unlocked,unlock]=useState(null)
  const lastTap=useRef(null), deferred=useRef(null)
  function openAfterTap(){
    const request=deferred.current
    if(!request)return
    deferred.current=null
    clearTimeout(request.timer)
    edit(request.task)
  }
  useEffect(()=>()=>clearTimeout(deferred.current?.timer),[])
  function resetDial(){
    clearTimeout(deferred.current?.timer)
    deferred.current=null
    lastTap.current=null
    drag.current=null
    preview(null)
    unlock(null)
    select(null)
  }
  const hubMotion=useMotion(selected,'select')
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
  useLayoutEffect(resetDial,[day,covered,state.prefs.hidden])
  useEffect(()=>{
    if(!selected)return
    const stop=()=>{if(document.hidden)resetDial()}
    document.addEventListener('visibilitychange',stop)
    const timer=unlocked?setTimeout(()=>{if(!drag.current)unlock(null)},8000):null
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',stop)}
  },[selected,unlocked])
  const layout=useMemo(()=>visibleLayout(state.prefs.hidden),[state.prefs.hidden])
  const width=layout[0].width
  const radius=t=>layout.find(v=>v.id===ring(t)).r
  const tasks=useMemo(()=>allTasks.filter(t=>layout.some(v=>v.id===ring(t))),[allTasks,layout])
  const blocks=useMemo(()=>tasks.filter(t=>t.time!=null&&!t.openEnd).map(t=>demo?.id===t.id?demo:t),[tasks,demo])
  const blends=useMemo(()=>layout.map(({id})=>overlaps(blocks.filter(t=>ring(t)===id))),[layout,blocks])
  // Retain only the current dial. Completion and selection leave geometry intact.
  const lastPaths=useRef(new Map())
  const paths=useMemo(()=>{
    const next=new Map()
    for(const t of blocks){
      const r=layout.find(v=>v.id===ring(t)).r
      const prev=lastPaths.current.get(t.id)
      if(prev&&prev.time===t.time&&prev.len===t.len&&prev.r===r&&prev.width===width&&prev.diameter===diameter){
        next.set(t.id,prev)
        continue
      }
      const hit=dialTargets(t,r,diameter)
      next.set(t.id,{r,width,diameter,time:t.time,len:t.len,
        target:arc(hit.hitStart,Math.min(hit.hitEnd,hit.hitStart+1439.9),r),
        shape:sector(t.time,Math.min(t.len,1440-t.time),r,width)})
    }
    return next
  },[blocks,layout,width,diameter])
  useLayoutEffect(()=>{lastPaths.current=paths},[paths])
  const focus=blocks.find(t=>t.id===selected)||tasks.find(t=>t.openEnd&&t.id===selected)
  const zones=focus&&unlocked===focus.id&&!focus.openEnd&&!focus.actual&&!focus.source?dialTargets(focus,radius(focus),diameter):null
  useOutside(!!focus,'.dial .arc,.dial .hub,.dial-area .hint',resetDial)
  const time=now.getHours()*60+now.getMinutes()
  const inner=layout.at(-1).r-width/2,outer=layout[0].r+width/2
  const [x,y]=point(time,inner-3),[x2,y2]=point(time,outer+4)
  const planned=useMemo(()=>tasks.filter(t=>!t.actual),[tasks])
  const plannedDuration=useMemo(()=>allocation(planned).total,[planned])
  const stats=useMemo(()=>({...total(progress.filter(t=>!t.actual&&layout.some(v=>v.id===ring(t)))),duration:plannedDuration}),[progress,layout,plannedDuration])
  const full=state.prefs.full
  const dialTime=clock(time,full).split(' ')
  function commit(t,next){
    if(t.actual)return
    if(t.time===next.time&&t.len===next.len)return
    if(t.days.length){
      const updated=change(state,day,t,{...next,from:day,days:[]})
      save(updated)
      toast('Moved this date only',updated,state)
      select(updated.tasks.at(-1).id)
    }else{
      const updated={...state,tasks:state.tasks.map(item=>item.id===t.id?{...item,time:next.time,len:next.len}:item)}
      save(updated)
      toast('Time changed',updated,state)
    }
  }
  function down(e,t,edge){
    if(e.button!==0||!e.isPrimary||drag.current||t.live)return
    e.preventDefault()
    svg.current.setPointerCapture(e.pointerId)
    const editing=unlocked===t.id&&selected===t.id
    if(!editing)unlock(null)
    drag.current={t,edge,editing,id:e.pointerId,last:angle(e,svg.current),delta:0,x:e.clientX,y:e.clientY,at:e.timeStamp}
  }
  function move(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    if(!d.editing){
      if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>12)d.moved=true
      return
    }
    if(!d.pending){
      const distance=Math.hypot(d.x-e.clientX,d.y-e.clientY)
      if(distance<(e.pointerType==='mouse'?6:13))return
      pulse(2)
    }
    const next=angle(e,svg.current)
    d.delta+=deltaAngle(d.last,next)
    d.last=next
    const prev=d.pending||d.t
    d.pending=adjust(d.t,d.edge,d.delta)
    if(prev.time!==d.pending.time||prev.len!==d.pending.len){pulse(2);preview(d.pending)}
  }
  function finish(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    drag.current=null
    preview(null)
    const prev=lastTap.current
    lastTap.current=null
    if(e.type!=='pointerup'){unlock(null);return}
    if(d.editing){
      unlock(null)
      if(d.pending){commit(d.t,d.pending);pulse(1)}
      return
    }
    // A swipe or a long press is never one of the two taps.
    if(d.moved||Math.hypot(e.clientX-d.x,e.clientY-d.y)>12||e.timeStamp-d.at>350)return
    select(d.t.id)
    if(prev&&prev.id===d.t.id&&prev.kind===e.pointerType&&e.timeStamp-prev.at<=380&&Math.hypot(prev.x-e.clientX,prev.y-e.clientY)<=28){
      pulse(2)
      if(d.t.openEnd||d.t.actual||d.t.source){
        deferred.current={task:d.t,timer:setTimeout(openAfterTap,180)}
      }
      else unlock(d.t.id)
    }else lastTap.current={id:d.t.id,kind:e.pointerType,at:e.timeStamp,x:e.clientX,y:e.clientY}
  }
  // The SVG face has no dependency on completion, time or sheet state.
  // Event listeners delegate to the current render's actions.
  const actions=useRef()
  useLayoutEffect(()=>{actions.current={down,edit}})
  const face=useMemo(()=><>
        {gradients}
        <g transform={'translate(180 180) scale('+((outer+17)/169)+') translate(-180 -180)'}>{labels}</g>
        <g transform={'translate(180 180) scale('+((inner-3)/96)+') translate(-180 -180)'}>{ticks}</g>
        {layout.map(({id,r})=><g key={id} aria-label={rings[id]} data-ring={id}>
          <circle cx="180" cy="180" r={r} fill="none" stroke="#27282f" strokeWidth={width}/>
          <circle cx="180" cy="180" r={r} fill="none" stroke="#15161b" strokeWidth={width} pathLength="1440" strokeDasharray=".8 59.2"/>
        </g>)}
        {/* Expanded targets go behind every exact segment so neighbours remain selectable. */}
        {blocks.map(t=>{
          return <path key={'hit'+t.id} className="arc" aria-hidden="true"
            d={paths.get(t.id).target}
            stroke="transparent" strokeWidth={width+3} fill="none" onPointerDown={e=>actions.current.down(e,t)}/>
        })}
        {blocks.map(t=>{
          return <g key={t.id} className="arc" data-plan-ring={ring(t)} style={{opacity:focus&&focus.id!==t.id?.45:1}} onPointerDown={e=>actions.current.down(e,t)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();actions.current.edit(t)}}} role="button" tabIndex="0" aria-label={t.title+' at '+clock(Math.floor(t.time),full)}>
            <path d={paths.get(t.id).shape} fill={'url(#grad'+t.color+')'}/>
          </g>
        })}
        {layout.map(({r},i)=>blends[i].map(({start,end,color})=>
          <path key={start} d={arc(start,Math.min(start+1439.99,end),r)}
            stroke={color} strokeWidth={width} fill="none" pointerEvents="none"/>
        ))}
        {tasks.filter(t=>t.openEnd).map(t=>{
          const [cx,cy]=point(t.time,radius(t))
          return <g key={t.id} className="arc" role="button" tabIndex="0" aria-label={t.title+' starts at '+clock(t.time,full)} onPointerDown={e=>actions.current.down(e,t)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();actions.current.edit(t)}}}>
            <circle cx={cx} cy={cy} r={18} fill="transparent"/>
            <circle className="marker-focus" cx={cx} cy={cy} r={10} fill="none" stroke="#e7efff" strokeWidth="1.6"/>
            <circle cx={cx} cy={cy} r={6} fill={colors[t.color]} stroke="#16171d" strokeWidth="2"/>
          </g>
        })}
  </>,[inner,outer,layout,width,blocks,paths,focus,full,blends,tasks])
  const DayIcon=time<360||time>=1140?Moon:time<600?Sunrise:time>990?Sunset:Sun
  const content=<>
        {day===today?<><DayIcon size={23} className="day-icon"/><div className="clock">{dialTime[0]}{dialTime[1]&&<small>{dialTime[1]}</small>}</div></>:<><CalendarDays size={22} className="day-icon"/><div className="clock other">{pretty(day,{month:'short',day:'numeric'})}</div></>}
        {stats.count>0?<><span className="count">{stats.done} of {stats.count} done</span>
        <div className="mini-meter">{range(Math.min(16,stats.count)).map(i=><i key={i} style={{background:i<Math.round(stats.pct*Math.min(16,stats.count)/100)?'var(--accent)':''}}/>)}</div></>:planned.length>0?<span className="count">{planned.length} {planned.length===1?'plan':'plans'}</span>:null}
  </>
  return <div className="dial-area">
    <div className="dial" data-count={layout.length} data-glass-skip={covered?'':undefined}>
      <svg onClickCapture={openAfterTap} data-editing={!!zones} viewBox="0 0 360 360" ref={svg} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} aria-label="24 hour schedule">
        {face}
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
      {focus?<button ref={hubMotion} className="hub selected" onClick={e=>{if(zones||e.detail===0)edit(focus)}} onDoubleClick={()=>edit(focus)}>
        <span style={{color:colors[focus.color]}}>{clock(Math.floor(focus.time),full)}</span>
        <strong>{focus.title}</strong><small>{drag.current?.pending?clock((focus.time+focus.len)%1440,full)+' end · '+duration(focus.len):zones?duration(Math.round(focus.len))+' · Edit':'Double-tap to edit'}</small>
      </button>:day===today?<Hub {...{state,save,toast,setFilter}}>{content}</Hub>:<div className="hub">{content}
      </div>}
    </div>
    <div className="key-row" data-count={layout.length}>
      {layout.map(({id})=><button key={id} aria-label={['Add time block to outer ring','Add task to middle ring','How to record on the inner ring'][id]} onClick={()=>{
        if(id===2)toast(day!==today?'Record from Today':state.running?'Tap Stop to finish':'Tap the time to record')
        else open(id===0?'block':'new')
      }}><RingKey index={id} visible={layout.map(v=>v.id)}/>{['Blocks','Tasks','Recorded'][id]}</button>)}
    </div>
    {focus?<div className="hint"><button onClick={resetDial} aria-label="Close selection"><X size={16}/> Close</button></div>:
      day===today&&!state.running&&!state.activities?.length&&!planned.length?<div className="summary"><span>Tap the time to record</span></div>:
      stats.duration>0&&<div className="summary"><span><Clock3/>{duration(stats.duration)} planned</span></div>}
  </div>
}

// plan() creates fresh objects when any checkbox changes. Compare every field,
// including the handlers, so recycled rows never retain stale edit actions.
function sameRow(prev,next){
  if(prev.t!==next.t){
    const keys=Object.keys(prev.t)
    if(keys.length!==Object.keys(next.t).length||keys.some(k=>!Object.hasOwn(next.t,k)||!Object.is(prev.t[k],next.t[k])))return false
  }
  return prev.open===next.open&&prev.finish===next.finish&&prev.canFinish===next.canFinish&&
    prev.mark===next.mark&&prev.edit===next.edit&&prev.full===next.full
}
const TaskRow=memo(function TaskRow({t,mark,edit,full,finish,canFinish,open}){
  const ref=useRef(null),[offset,setOffset]=useState(0)
  const click=useRef(0)
  const hold=useRef(null)
  function cancelHold(){clearTimeout(hold.current);hold.current=null}
  useEffect(()=>cancelHold,[])
  const rowMotion=useMotion(t.done,'check')
  const timed=t.time!=null
  const [time,period]=timed?clock(Math.floor(t.time),full).split(' '):[]
  const meta=[t.carry?'From yesterday':t.source?'Continues tomorrow':'',t.actual?t.live?'Recording':'Recorded':t.major?'Block':t.event?'Event':'',t.startedAt?'In progress':t.openEnd?'No end time':timed?(t.len<1?Math.floor(t.len*60)+'s':duration(Math.round(t.len))):''].filter(Boolean).join(' · ')
  const color=colors[t.color]
  function pointerDown(e){
    if(e.button!==0||e.target.closest(".complete-task,.finish-plan"))return
    cancelHold()
    if(!t.actual&&!t.startedAt&&!t.done)hold.current=setTimeout(()=>{
      ref.current=null
      click.current=Date.now()+1200
      pulse(2)
      open('quick',t.id)
    },440)
    ref.current={x:e.clientX,y:e.clientY,id:e.pointerId}
  }
  function pointerMove(e){
    const start=ref.current
    if(!start||start.id!==e.pointerId)return
    const dx=e.clientX-start.x,dy=e.clientY-start.y
    if(Math.hypot(dx,dy)>7)cancelHold()
    if(t.event)return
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
    cancelHold()
    const s=ref.current
    if(!s)return
    if(s.swiping){
      click.current=Date.now()+350
      if(Math.abs(s.dx)>=66){if(canFinish&&s.dx>0)finish(t);else mark(t,s.dx>0)}
    }
    ref.current=null
    setOffset(0)
  }
  return <div ref={rowMotion} className={'task-row '+(timed?'timed ':'')+(t.done?'done':'')} style={{'--color':color}}>
    {timed&&<><time>{time}<small>{period}</small></time><div className="rail"><i/></div></>}
    <div className={'swipe '+(offset<0?'undo':'')} onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerUp={pointerUp} onPointerCancel={()=>{cancelHold();ref.current=null;setOffset(0)}} onContextMenu={e=>e.preventDefault()}
      onClickCapture={e=>{if(Date.now()<click.current){e.preventDefault();e.stopPropagation()}}}>
      {offset!==0&&<span className="swipe-bg">{offset>0?<><Check size={17}/>Done</>:<><Undo2 size={17}/>Undo</>}</span>}
      <Card className="task-card" style={{transform:'translateX('+offset+'px)',transition:offset?'none':undefined}}>
        <button className="task-main" onClick={()=>edit(t)}><i className="color-bar"/>
          <span><strong>{t.title}</strong>
          {(meta||t.notify)&&<small>{meta}{t.notify&&!t.carry&&!t.done&&<span className="bell"><Bell size={13} aria-label="Notification enabled"/>{!timed&&clock(t.notifyTime??540,full)}</span>}</small>}</span>
        </button>
        {canFinish?<button className="finish-plan" aria-label={'Finish '+t.title} onClick={()=>finish(t)}>Finish</button>:!t.event&&<div className="complete-task"><Checkbox theme="dark" label={'Complete '+t.title} shape="circle" color="#488aff" checked={!!t.done} onChange={on=>mark(t,on)}/></div>}
      </Card>
    </div>
  </div>
},sameRow)
export function Timeline(props){
  const {tasks,state,save,filter,setFilter,calendar}=props
  const hidden=useMemo(()=>{
    const layout=visibleLayout(calendar?[]:state.prefs.hidden)
    return [0,1,2].filter(i=>!layout.some(v=>v.id===i))
  },[calendar,state.prefs.hidden])
  const items=useMemo(()=>hidden.length?tasks.filter(t=>t.time===null||!hidden.includes(ring(t))):tasks,[tasks,hidden])
  const updateRings=hidden=>save(s=>({...s,prefs:{...s.prefs,hidden}}))
  const finish=useCallback(t=>{
    const next=finishPlan(state,t.startedOn||props.day,t)
    if(next===state)return props.toast('Set an end time manually')
    save(next)
    pulse(1)
  },[state,props.day])
  const [limit,more]=useBatches(items.length,props.day+'-'+filter,12)
  const visible=items.slice(0,limit)
  const rows=timed=>visible.filter(t=>(t.time!=null)===timed).map(t=><TaskRow key={t.id} open={props.open} t={t} finish={t.openEnd?finish:null} canFinish={!!elapsedPlan(props.day,t,props.now)} mark={props.mark} edit={props.edit} full={props.full}/>)
  const flexible=rows(false)
  const yesterday=shift(props.day,-1)
  const active=useMemo(()=>state.tasks.filter(t=>t.startedAt),[state.tasks])
  const overnight=useMemo(()=>active.length&&props.today===props.day&&filter!=='Completed'
    ?plan({...state,tasks:active},yesterday).filter(t=>elapsedPlan(yesterday,t,props.now)):[]
  ,[active,props.today,props.day,filter,state.log,state.skip,yesterday,props.now])
  const reminders=useMemo(()=>calendar?[]:marksOn(state,props.day),[calendar,state.marks,props.day])
  return <section className="timeline">
    {!calendar&&reminders.length>0&&<div className="day-reminders"><Marks {...props} reminders={reminders}/></div>}
    {!calendar&&<div className="section-title"><h2>Timeline</h2>
      <Filter value={filter} set={setFilter} hidden={hidden} toggle={i=>{setFilter('All');updateRings(changeRings(hidden,i))}}/></div>}
    {!calendar&&<Earlier {...props}/>}
    {overnight.map(t=><Card key={t.id} className="ongoing"><span><strong>{t.title}</strong><small>Yesterday · {clock(t.time,props.full)}</small></span><button className="finish-plan" onClick={()=>finish({...t,startedOn:yesterday})}>Finish</button></Card>)}
    {rows(true)}
    {flexible.length>0&&<><h3 className="anytime">Anytime</h3>{flexible}</>}
    {more}
    {!items.length&&!overnight.length&&(!calendar||filter!=='All'||tasks.length>0)&&<Card className="empty"><CircleCheck/><h3>{filter!=='All'?filter==='Completed'?'No completed tasks':'No tasks left':tasks.length?'No items in these rings':reminders.length?'No tasks scheduled':'Nothing planned'}</h3>
      {tasks.length||filter!=='All'?<button onClick={()=>{setFilter('All');save({...state,prefs:{...state.prefs,hidden:[]}})}}>Show all tasks</button>:!calendar&&<Button onClick={()=>props.open('choose')}>Add plan</Button>}</Card>}
  </section>
}
const codes=[
  ['plan','Schedule','#7cb5ff'],['due','Bills','#ffb575'],['mark','Reminders','#d3abff'],['note','Journal','#61e2c4']
]
export function Calendar({rows,now,open,state,save,day,today,setDay,goto,note,children}){
  const first=day.slice(0,8)+'01',start=monday(first)
  const end=month(first,1)
  const count=Math.ceil((Date.parse(end)-Date.parse(start))/604800000)*7
  const grid=useMemo(()=>calendarCounts(state,start,count),[state.tasks,state.activities,state.running,state.running?now:null,state.skip,state.marks,state.marked,state.notes,start,count,today])
  const [,bills,other,entries]=grid.get(day)
  const {done,count:tasks}=total(rows)
  const summary=tasks?done+' of '+tasks+' done':rows.length?rows.length+(rows.length===1?' plan':' plans'):(bills+other-(state.marked?.[day]?1:0))?'':'Nothing scheduled'
  const journalLabel=entries?'Journal ('+entries+')':'Write note'
  return <div className="columns calendar">
    <MonthGrid {...{day,today,setDay,first,end,start,count,grid}}/>
    <section className="agenda">
      <header className="agenda-head">
        <div aria-live="polite">
          <h2>{(day===today?'Today, ':'')+pretty(day,day===today?{day:'numeric',month:'short'}:{weekday:'short',day:'numeric',month:'short'})}</h2>
          {summary&&<small>{summary}</small>}
        </div>
        <div className="day-tools">
          <Button className="round" aria-label="View dial" title="View dial" onClick={()=>goto('day')}><Clock3 size={20}/></Button>
          <Button className="round" aria-label={journalLabel} title={journalLabel} onClick={note}><NotebookPen size={19}/>{entries>0&&<i aria-hidden="true"/>}</Button>
        </div>
      </header>
      {state.marked?.[day]&&<button className="remove-star" onClick={()=>save(markDate(state,day))}><Star size={16}/>Remove star</button>}
      <Marks {...{state,day,save,today,open}}/>
      {children}
      <UpcomingPayments key={first} {...{state,first,today,setDay}}/>
    </section>
  </div>
}

const MonthGrid=memo(function MonthGrid({day,today,setDay,first,end,start,count,grid}){
  return (
    <Card className="calendar-box">
      <div className="section-title">
        <DateInput day={day} setDay={setDay}><h2>{pretty(day,{month:'long',year:'numeric'})}</h2><ChevronDown size={16}/></DateInput>
        <div className="row">{[-1,1].map(n=><Button key={n} aria-label={n<0?'Previous month':'Next month'} className="round cap" onClick={()=>setDay(month(day,n))}>{n<0?<ChevronLeft/>:<ChevronRight/>}</Button>)}</div>
      </div>
      <div className="grid-month">
        {range(7).map(i=><small key={i}>{weekdays[(i+1)%7]}</small>)}
        {range(count).map(i=>{
          const d=shift(start,i),counts=grid.get(d)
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
  )
})
