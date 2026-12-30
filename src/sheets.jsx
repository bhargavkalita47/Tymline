import {useEffect,useRef,useState} from 'react'
import {Check,Trash2,ChevronRight,X,Flame,Moon} from 'lucide-react'
import {colors,hhmm,minutes,plan,total,change,pretty,date,range,shift,duration,journalStats,openSlot,weekdays} from './model.mjs'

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
export function Form({event,task,day,any,state,save,setDay,toast,close}){
  const [t,set]=useState(task||{title:'',time:any?null:(openSlot(plan(state,day))??540),len:30,color:event?1:0,event,days:[],notes:''})
  const [from,choose]=useState(day),[scope,apply]=useState(task?.days.length?'one':'new')
  const [error,report]=useState(''),[del,ask]=useState(false)
  const [time,remember]=useState(t.time??openSlot(plan(state,day))??540)
  const patch=p=>{set({...t,...p});report('')}
  const recurring=task?.days.length>0
  const occurrence=recurring&&scope==='one'
  const days=occurrence?[]:t.days
  function commit(remove=false){
    if(!remove){
      if(!t.title.trim())return report(event?'Enter an event name.':'Enter a task name.')
      if(!from)return report('Pick a date.')
      if(t.time!==null&&(!Number.isFinite(t.time)||!Number.isInteger(+t.len)||t.len<5||t.time+Number(t.len)>1440))return report('Use a block of at least 5 minutes ending by midnight.')
    }
    const next=remove?null:{event,title:t.title.trim(),from,days,time:t.time,len:Number(t.len)||30,color:t.color,notes:t.notes}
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
    {!event&&<div className="segment" role="group" aria-label="Schedule">
      <button type="button" aria-pressed={t.time!==null} onClick={()=>patch({time})}>Time block</button>
      <button type="button" aria-pressed={t.time===null} onClick={()=>patch({time:null})}>Anytime</button>
    </div>}
    <div className="field-row name-field"><input aria-label={event?'Event name':'Task name'} placeholder={event?'Event name':'Task name'} required autoFocus={!task} maxLength={110} value={t.title} onChange={e=>patch({title:e.target.value})}/></div>
    {recurring&&<div className="segment">{['one','series'].map((v,i)=><button type="button" key={v} aria-pressed={scope===v} onClick={()=>{apply(v);choose(day);ask(false)}}>{i?'This & following':'Just this day'}</button>)}</div>}
    <div className="field-row"><label>Date<input type="date" min="1000-01-01" max="9999-12-31" required value={from} disabled={scope==='series'} onChange={e=>choose(e.target.value)}/></label>
    </div>
    {t.time!==null&&<><div className="field-row">
      <label>Start<input type="time" required value={Number.isFinite(t.time)?hhmm(t.time):''} onChange={e=>{const n=minutes(e.target.value);remember(n);patch({time:n})}}/></label>
      <label>Duration (min)<input type="number" inputMode="numeric" min="5" max="1440" required value={t.len} onChange={e=>patch({len:e.target.value})}/></label>
    </div></>}
    <div className="palette">{colors.map((c,i)=><button type="button" aria-pressed={t.color===i} aria-label={['Lime','Violet','Orange','Blue','Pink','Mint','Yellow'][i]} key={c} style={{background:c}} onClick={()=>patch({color:i})}>{t.color===i&&<Check size={18}/>}</button>)}</div>
    <label>Notes<textarea placeholder="Optional details" rows={2} value={t.notes} onChange={e=>patch({notes:e.target.value})}/></label>
    {error&&<p role="alert" className="warn">{error}</p>}
    {del?<div className="confirm"><span>{scope==='series'?'Remove from this day onward?':event?'Remove this event?':'Remove this task?'}</span><button type="button" onClick={()=>ask(false)}>Cancel</button><button type="button" className="danger" onClick={()=>commit(true)}>Remove</button></div>:
    <div className="actions">{task&&<button className="danger" type="button" aria-label={event?'Delete event':'Delete task'} onClick={()=>ask(true)}><Trash2 size={20}/></button>}
      <button className="primary" type="submit">{task?'Save changes':event?'Add event':'Add task'}</button></div>}
  </form>
}
export function Settings({state,save,close,day,today,toast}){
  const [ask,setAsk]=useState(false)
  const pref=p=>save({...state,prefs:{...state.prefs,...p}})
  return <div className="settings">
    <Switch on={state.prefs.full} toggle={full=>pref({full})}>24-hour time</Switch>
    <Switch on={state.prefs.plus} toggle={plus=>pref({plus})}>Preview monthly ad-free plan</Switch>
    {state.tasks.some(t=>t.starter)&&<>{ask?<div className="confirm"><span>Remove the sample tasks, including completed items?</span><button onClick={()=>setAsk(false)}>Cancel</button><button className="danger" onClick={()=>{
      const tasks=state.tasks.filter(t=>!t.starter)
      save({...state,tasks})
      close();toast('Starter routine removed')
    }}>Remove</button></div>:<button className="setting" onClick={()=>setAsk(true)}>Remove sample tasks<ChevronRight size={18}/></button>}</>}
    <small>Stored on this device</small>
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
  const {streak,points}=journalStats(state.notes,today)
  const done=stats.reduce((s,a)=>s+a.done,0)
  const planned=stats.reduce((s,a)=>s+a.count,0)
  const sl=days.map(d=>state.sleep[d]?.diff||0)
  const nights=sl.filter(Boolean).length
  const avg=nights?duration(Math.round(sl.reduce((a,b)=>a+b,0)/nights)):'—'
  const chart=(nums,scale)=> <div className="chart">{days.map((d,i)=><button key={d} onClick={()=>setDay(d)} aria-label={pretty(d)}>
    <small>{nums[i]==null?'–':scale?duration(nums[i]):nums[i]+'%'}</small>
    <span><i style={{height:(scale?nums[i]*100/Math.max(...sl,540):nums[i])+'%',background:scale?'#AD9AFF':'#61E2C4'}}/></span>
    <small>{weekdays[date(d).getDay()]}</small></button>)}</div>
  return <div className="insights">
    <section><h3>Last 7 days</h3><h2>{done} of {planned} tasks done</h2>{chart(stats.map(s=>s.count?s.pct:null))}</section>
    <section><div className="section-title"><h3>Sleep</h3><button onClick={()=>open('sleep')}><Moon size={16}/> {state.sleep[day]?'Edit sleep':'Log sleep'}</button></div>
      <h2>{avg} <small>average · {nights} nights</small></h2>{chart(sl.map(m=>m||null),true)}</section>
    <section className="awards"><div className="section-title"><h2>Journal</h2><span><Flame size={18}/> {streak} day streak</span></div>
      <h2>{points} points</h2></section>
    {!state.prefs.plus&&<aside className="sample"><span>Ad preview</span><button onClick={()=>open('settings')}>Go ad-free</button></aside>}
  </div>
}
