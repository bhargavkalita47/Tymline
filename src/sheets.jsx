import {useEffect,useRef,useState} from 'react'
import {Check,Plus,Trash2,ChevronRight,Minus,X,Clock3,Pause,Play,RotateCcw,Timer,Archive,CalendarDays,Flame,Star,Moon,ShieldCheck,Sparkles,Info} from 'lucide-react'
import {icons,TaskIcon} from './planner.jsx'
import {weekdays,repeatDays,colors,clock,hhmm,minutes,plan,total,change,record,remaining,pretty,date,range,shift,pad,duration,streak,openSlot,archive} from './model.mjs'

export function Sheet({children,close,title}){
  const ref=useRef()
  useEffect(()=>{
    const d=ref.current
    d.showModal()
    document.body.classList.add('no-scroll')
    return ()=>{document.body.classList.remove('no-scroll');d.close()}
  },[])
  return <dialog ref={ref} onClick={e=>{if(e.target===ref.current)close()}} aria-label={title} onCancel={e=>{e.preventDefault();close()}}>
    <div className="sheet">
      <div className="section-title"><h2>{title}</h2><button aria-label="Close" className="round" onClick={close}><X size={20}/></button></div>
      {children}
    </div>
  </dialog>
}
export function Switch({on,toggle,children}){
  return <button type="button" className="setting" role="switch" aria-checked={!!on} onClick={()=>toggle(!on)}><span>{children}</span><i/></button>
}
export function Form({task,day,any,state,save,setDay,toast,close}){
  const [t,set]=useState(task||{title:'',time:any?null:openSlot(plan(state,day)),len:30,unit:'check',goal:1,color:0,icon:'task',days:[],notes:''})
  const [from,choose]=useState(day),[scope,apply]=useState(task?.days.length?'one':'new')
  const [error,report]=useState(''),[del,ask]=useState(false)
  const [time,remember]=useState(t.time??openSlot(plan(state,day))??540)
  const patch=p=>{set({...t,...p});report('')}
  const recurring=task?.days.length>0
  const occurrence=recurring&&scope==='one'
  const days=occurrence?[]:t.days
  const overlap=plan(state,from).find(b=>b.id!==task?.id&&b.time!==null&&t.time!==null&&b.time<t.time+Number(t.len)&&b.time+b.len>t.time)
  function commit(remove=false){
    if(!remove){
      if(!t.title.trim())return report('Enter a task name.')
      if(!from)return report('Pick a date.')
      if(t.time!==null&&(!Number.isFinite(t.time)||!Number.isInteger(+t.len)||t.len<5||t.time+Number(t.len)>1440))return report('Use a block of at least 5 minutes ending by midnight.')
      if(t.unit!=='check'&&(!Number.isInteger(+t.goal)||t.goal<1||t.goal>1440))return report('Use a target between 1 and 1440.')
    }
    const next=remove?null:{...t,title:t.title.trim(),from,days,len:Number(t.len)||30,goal:t.unit==='check'?1:Number(t.goal)}
    save(change(state,day,task,next,scope))
    if(next) {
      let target=from
      while(days.length&&!days.includes(date(target).getDay()))target=shift(target,1)
      setDay(target)
    }
    close()
    toast(remove?'Removed from plan':task?'Changes saved':'Added to plan')
  }
  return <form onSubmit={e=>{e.preventDefault();commit()}}>
    <div className="field-row name-field"><TaskIcon task={t}/><input aria-label="Task name" placeholder="Task name" required autoFocus={!task} maxLength={110} value={t.title} onChange={e=>patch({title:e.target.value})}/></div>
    {recurring&&<div className="segment">{['one','series'].map((v,i)=><button type="button" key={v} aria-pressed={scope===v} onClick={()=>{apply(v);choose(day);ask(false)}}>{i?'This & following':'Just this day'}</button>)}</div>}
    <div className="field-row"><label>Date<input type="date" min="1000-01-01" max="9999-12-31" required value={from} disabled={scope==='series'} onChange={e=>choose(e.target.value)}/></label>
      <label>Schedule<select aria-label="Schedule" value={t.time===null?'any':'timed'} onChange={e=>patch({time:e.target.value==='any'?null:time})}>
        <option value="timed">Time block</option><option value="any">Anytime</option></select></label></div>
    {t.time!==null&&<><div className="field-row">
      <label>Start<input type="time" required value={Number.isFinite(t.time)?hhmm(t.time):''} onChange={e=>{const n=minutes(e.target.value);remember(n);patch({time:n})}}/></label>
      <label>Duration (min)<input type="number" inputMode="numeric" min="5" max="1440" required value={t.len} onChange={e=>patch({len:e.target.value})}/></label>
    </div>{overlap&&<p className="warn">Overlaps {overlap.title}. Both will appear in the timeline.</p>}</>}
    {!occurrence&&<><label>Repeat<select aria-label="Repeat" value={!days.length?'once':days.length===7?'daily':days.length===5&&days.every(n=>n>=1&&n<=5)?'weekdays':'custom'}
      onChange={e=>patch({days:({once:[],daily:repeatDays,weekdays:[1,2,3,4,5],custom:[date(from||day).getDay()]})[e.target.value]})}>
      <option value="once">Only once</option><option value="daily">Every day</option><option value="weekdays">Weekdays</option><option value="custom">Custom days</option>
    </select></label>
    {!!days.length&&<div className="days">{repeatDays.map(n=><button type="button" key={n} aria-label={weekdays[n]} aria-pressed={days.includes(n)} onClick={()=>patch({days:days.includes(n)?days.filter(d=>d!==n):[...days,n]})}>{weekdays[n][0]}</button>)}</div>}</>}
    <div className="field-row"><label>Goal<select aria-label="Goal" value={t.unit} onChange={e=>patch({unit:e.target.value,goal:e.target.value==='minutes'?25:e.target.value==='count'?8:1})}>
      <option value="check">Check off</option><option value="count">Count</option><option value="minutes">Focus timer</option></select></label>
      {t.unit!=='check'&&<label>{t.unit==='minutes'?'Minutes':'Target'}<input required type="number" min="1" max="1440" value={t.goal} onChange={e=>patch({goal:e.target.value})}/></label>}</div>
    <div className="palette">{colors.map((c,i)=><button type="button" aria-pressed={t.color===i} aria-label={['Lime','Violet','Orange','Blue','Pink','Mint','Yellow'][i]} key={c} style={{background:c}} onClick={()=>patch({color:i})}>{t.color===i&&<Check size={18}/>}</button>)}</div>
    <div className="symbols">{Object.entries(icons).map(([id,Icon])=><button key={id} aria-label={id+' icon'} type="button" aria-pressed={t.icon===id} onClick={()=>patch({icon:id})}><Icon size={20}/></button>)}</div>
    <label>Notes<textarea placeholder="Optional details" rows={2} value={t.notes} onChange={e=>patch({notes:e.target.value})}/></label>
    {error&&<p role="alert" className="warn">{error}</p>}
    {del?<div className="confirm"><span>{scope==='series'?'Remove from this day onward?':'Remove this task?'}</span><button type="button" onClick={()=>ask(false)}>Cancel</button><button type="button" className="danger" onClick={()=>commit(true)}>Remove</button></div>:
    <div className="actions">{task&&<button className="danger" type="button" aria-label="Delete task" onClick={()=>ask(true)}><Trash2 size={20}/></button>}
      <button className="primary" type="submit">{task?'Save changes':'Add task'}</button></div>}
  </form>
}
export const countdown=(timer,now)=>{
  const seconds=remaining(timer,now)
  return pad(Math.floor(seconds/60))+':'+pad(seconds%60)
}
export function Details({task:t,now,day,today,state,save,close,edit,mark}){
  const other=state.timer&&(state.timer.id!==t.id||state.timer.day!==day)
  const timer=other?null:state.timer
  function toggle(){
    const base=timer||{goal:t.goal,id:t.id,day,seconds:(t.goal-t.value)*60}
    save({...state,timer:base.end?{...base,seconds:remaining(base,Date.now()),end:null}:{...base,end:Date.now()+base.seconds*1000}})
  }
  return <div className="details">
    <div className="row"><TaskIcon task={t}/><div><h2>{t.title}</h2><small>{pretty(day)} · {t.time===null?'Anytime':clock(t.time,state.prefs.full)+' – '+clock(t.time+t.len,state.prefs.full)}</small></div></div>
    {t.notes&&<p>{t.notes}</p>}
    {t.unit!=='check'&&<div className="stepper"><button className="round" disabled={t.value===0} onClick={()=>save(record(state,day,t.id,t.value-1))}><Minus/></button>
      <b>{t.value} / {t.goal} {t.unit==='minutes'?'min':''}</b><button className="round" disabled={t.done} onClick={()=>save(record(state,day,t.id,t.value+1))}><Plus/></button></div>}
    {t.unit==='minutes'&&!t.done&&day===today&&(other?<p>Finish or reset your other timer first.</p>:<div className="actions">
      <button onClick={toggle}>{timer?.end?<Pause size={17}/>:<Play size={17}/>}{timer?countdown(timer,now):'Start timer'}</button>
      {timer&&<button aria-label="Reset timer" onClick={()=>save({...state,timer:null})}><RotateCcw size={18}/></button>}</div>)}
    <div className="actions"><button onClick={()=>edit(t)}>Edit task</button><button className="primary" onClick={()=>{mark(t,!t.done);close()}}>{t.done?'Mark undone':'Mark done'}</button></div>
  </div>
}
export function Settings({state,save,close,day,today,toast}){
  const [ask,setAsk]=useState(false)
  const pref=p=>save({...state,prefs:{...state.prefs,...p}})
  return <div className="settings">
    <Switch on={state.prefs.full} toggle={full=>pref({full})}>24-hour time</Switch>
    <Switch on={state.prefs.plus} toggle={plus=>pref({plus})}>Preview monthly ad-free plan</Switch>
    <p>Test mode only. The free layout includes a sample ad in Insights. No purchases or live ads.</p>
    <details className="manage"><summary>Manage recurring habits</summary>
      {state.tasks.filter(t=>t.days.length&&!t.until).length===0&&<p>Create a repeating task to add a habit.</p>}
      {state.tasks.filter(t=>t.days.length&&!t.until).map(t=><div className="setting" key={t.id}>
        <span>{t.title}</span><button onClick={()=>save(archive(state,t,today))}>{t.archived?'Restore':'Archive'}</button>
      </div>)}
      <p>Archiving pauses the routine from today and keeps past check-ins.</p>
    </details>
    <h3>Using the planner</h3><p>Swipe a task right to complete it or left to undo. Tap a task to edit it or log progress. Drag a dial block to reschedule it for the day, or pull its white handles to resize it.</p>
    <p>Choose Calendar to view a different month. Tap the month name to jump to any date.</p>
    {state.tasks.some(t=>t.starter)&&<>{ask?<div className="confirm"><span>Remove the starter routine, including completed items?</span><button onClick={()=>setAsk(false)}>Cancel</button><button className="danger" onClick={()=>{
      const tasks=state.tasks.filter(t=>!t.starter)
      save({...state,tasks,timer:tasks.some(t=>t.id===state.timer?.id)?state.timer:null})
      close();toast('Starter routine removed')
    }}>Remove</button></div>:<button className="setting" onClick={()=>setAsk(true)}>Remove starter routine<ChevronRight size={18}/></button>}</>}
    <h3>Tymline 0.3</h3><p>Plans and journal entries stay on this device. Browser and Android data are separate. Clearing app data removes your entries.</p>
  </div>
}

export function Sleep({state,day,save,close}){
  const previous=state.sleep[day]
  const [bed,setBed]=useState(previous?.bed||'23:00'),[wake,setWake]=useState(previous?.wake||'07:00')
  const diff=(minutes(wake)-minutes(bed)+1440)%1440
  return <form onSubmit={e=>{e.preventDefault();save({...state,sleep:{...state.sleep,[day]:{bed,wake,diff}}});close()}}>
    <p>Wake-up date · {pretty(day)}</p>
    <div className="field-row"><label>Fell asleep<input type="time" required value={bed} onChange={e=>setBed(e.target.value)}/></label>
    <label>Woke up<input type="time" required value={wake} onChange={e=>setWake(e.target.value)}/></label></div>
    <div className="actions">{previous&&<button className="danger" type="button" onClick={()=>{const sleep={...state.sleep};delete sleep[day];save({...state,sleep});close()}}>Remove</button>}
    <button className="primary" disabled={!diff}>Log {duration(diff)}</button></div>
  </form>
}

export function Insights({day,today,state,open,setDay}){
  const days=range(7).map(i=>shift(day,i-6))
  const stats=days.map(d=>total(plan(state,d)))
  const n=streak(state,today)
  const done=stats.reduce((s,a)=>s+a.done,0)
  const planned=stats.reduce((s,a)=>s+a.count,0)
  const sl=days.map(d=>state.sleep[d]?.diff||0)
  const nights=sl.filter(Boolean).length
  const avg=nights?duration(Math.round(sl.reduce((a,b)=>a+b,0)/nights)):'—'
  const logged=Object.keys(state.log).filter(d=>d<=today).map(d=>total(plan(state,d)))
  const badges=[['First step',logged.some(d=>d.done),'Complete a task'],['Full day',logged.some(d=>d.pct===100),'Finish a whole day'],['On a roll',n>=3,'Keep a 3-day streak'],['On paper',!!state.notes.length,'Write a journal entry']]
  const chart=(nums,scale)=> <div className="chart">{days.map((d,i)=><button key={d} onClick={()=>setDay(d)} aria-label={pretty(d)}>
    <small>{nums[i]==null?'–':scale?duration(nums[i]):nums[i]+'%'}</small>
    <span><i style={{height:(scale?nums[i]*100/Math.max(...sl,540):nums[i])+'%',background:scale?'#AD9AFF':'#61E2C4'}}/></span>
    <small>{weekdays[date(d).getDay()]}</small></button>)}</div>
  return <div className="insights">
    <section><h3>Last 7 days</h3><h2>{done} of {planned} tasks done</h2>{chart(stats.map(s=>s.count?s.pct:null))}</section>
    <section><div className="section-title"><h3>Sleep</h3><button onClick={()=>open('sleep')}><Moon size={16}/> {state.sleep[day]?'Edit sleep':'Log sleep'}</button></div>
      <h2>{avg} <small>average · {nights} nights</small></h2>{chart(sl.map(m=>m||null),true)}</section>
    <section className="awards"><div className="section-title"><h2>Awards</h2><span><Flame size={18}/> {n} day streak</span></div>
      <div className="badges">{badges.map(([name,earned,info])=><div key={name} className={earned?'earned':''}><Star size={27}/><b>{name}</b><small>{info}</small></div>)}</div></section>
    {!state.prefs.plus&&<aside className="sample"><span>Ad preview</span><span>Free plan · Test placement</span><button onClick={()=>open('settings')}>Go ad-free</button></aside>}
  </div>
}
