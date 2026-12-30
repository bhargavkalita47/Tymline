import {Card,Finish,GlassToggle} from './components/liquid-glass/finish'
import {Trends} from './stats.jsx'
import {native,pulse,parseBackup} from './mobile.mjs'
import {DateInput,TimeField,useOutside,Confirm} from './controls.jsx'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Check,Trash2,ChevronRight,X,Flame,Moon} from 'lucide-react'
import {randomColor,colors,hhmm,minutes,plan,total,change,pretty,date,range,shift,duration,journalStats,openSlot,weekdays} from './model.mjs'

export function Sheet({children,close,title}){
  const ref=useRef()
  useLayoutEffect(()=>{
    const d=ref.current
    d.showModal()
    document.body.classList.add('no-scroll')
    return ()=>{document.body.classList.remove('no-scroll');d.close()}
  },[])
  return <dialog ref={ref} onClick={e=>{if(e.target===ref.current)close()}} aria-label={title} onCancel={e=>{e.preventDefault();close()}}>
    <div className="sheet" data-glass-host=""><Finish floating/>
      <div className="section-title"><h2>{title}</h2><button aria-label="Close" className="round" onClick={close} data-glass-host=""><Finish/><X size={20}/></button></div>
      {children}
    </div>
  </dialog>
}
export function Switch({on,toggle,children}){
  return <button type="button" className="setting" role="switch" aria-checked={!!on} onClick={()=>toggle(!on)}><span>{children}</span><GlassToggle on={on}/></button>
}
export function Form({event,task,day,any,state,save,setDay,toast,close}){
  const [t,set]=useState(()=>task||{title:'',time:any?null:(openSlot(plan(state,day))??540),len:30,color:randomColor(),event,days:[],notes:''})
  const [from,choose]=useState(day),[scope,apply]=useState(task?.days.length?'one':'new')
  const [error,report]=useState(''),[del,ask]=useState(false)
  useOutside(del,'.confirm',()=>ask(false))
  const [time,remember]=useState(()=>t.time??openSlot(plan(state,day))??540)
  const patch=p=>{set({...t,...p});report('')}
  const recurring=task?.days.length>0
  const occurrence=recurring&&scope==='one'
  const days=occurrence?[]:t.days
  function invalid(message){pulse(3);report(message)}
  function commit(remove=false){
    if(!remove){
      if(!t.title.trim())return invalid(event?'Enter an event name.':'Enter a task name.')
      if(!from)return invalid('Pick a date.')
      if(t.time!==null&&(!Number.isFinite(t.time)||!Number.isInteger(+t.len)||t.len<5||t.time+Number(t.len)>1440))return invalid('Use a block of at least 5 minutes ending by midnight.')
    }
    const next=remove?null:{event:event||!!t.major,major:!!t.major,title:t.title.trim(),from,days,time:t.time,len:Number(t.len)||30,color:t.color,notes:t.notes}
    pulse(1)
    save(change(state,day,task,next,scope))
    if(next) {
      let target=from
      while(days.length&&!days.includes(date(target).getDay()))target=shift(target,1)
      setDay(target)
    }
    close()
    toast(remove?'Removed from plan':task?'Changes saved':'Added to plan')
  }
  return <form noValidate onSubmit={e=>{e.preventDefault();commit()}}>
    {!event&&<div className="segment" role="group" aria-label="Schedule">
      <button type="button" aria-pressed={t.time!==null&&!t.major} onClick={()=>patch({time,major:false})}>Scheduled</button>
      <button type="button" aria-pressed={t.time===null} onClick={()=>patch({time:null,major:false})}>Anytime</button>
      <button type="button" aria-pressed={!!t.major} onClick={()=>patch({time,major:true})}>Routine</button>
    </div>}
    <div className="field-row name-field"><input aria-label={event?'Event name':t.major?'Routine name':'Task name'} placeholder={event?'Event name':t.major?'Routine name':'Task name'} required autoFocus={!task} maxLength={110} value={t.title} onChange={e=>patch({title:e.target.value})}/></div>
    {recurring&&<div className="segment">{['one','series'].map((v,i)=><button type="button" key={v} aria-pressed={scope===v} onClick={()=>{apply(v);choose(day);ask(false)}}>{i?'This & following':'Just this day'}</button>)}</div>}
    <div className="picker-field">Date<DateInput day={from} setDay={choose} disabled={scope==='series'}/></div>
    {t.time!==null&&<><div className="field-row">
      <TimeField label="Start" value={t.time} full={state.prefs.full} onChange={n=>{remember(n);patch({time:n})}}/>
      <label>Minutes<input type="text" inputMode="numeric" maxLength={4} required value={t.len} onChange={e=>patch({len:e.target.value.replace(/[^0-9]/g,'')})}/></label>
    </div></>}
    {!occurrence&&<div><small className="repeat-hint">Repeat weekly · choose days</small><div className="days" aria-label="Repeat weekly">{[1,2,3,4,5,6,0].map(i=><button type="button" key={i} aria-label={'Repeat '+weekdays[i]} aria-pressed={days.includes(i)} onClick={()=>patch({days:days.includes(i)?days.filter(n=>n!==i):[...days,i]})}>{weekdays[i].slice(0,2)}</button>)}</div></div>}
    <div className="palette">{colors.map((c,i)=><button type="button" aria-pressed={t.color===i} aria-label={['Lime','Violet','Orange','Blue','Pink','Mint','Yellow'][i]} key={c} style={{background:c}} onClick={()=>patch({color:i})}>{t.color===i&&<Check size={18}/>}</button>)}</div>
    <label>Notes<textarea placeholder="Optional details" rows={2} value={t.notes} onChange={e=>patch({notes:e.target.value})}/></label>
    {error&&<p role="alert" className="warn">{error}</p>}
    {del?<Confirm label={scope==='series'?'Remove future tasks':event?'Slide to delete event':'Slide to delete task'} cancel={()=>ask(false)} action={()=>commit(true)}/>:
    <div className="actions">{task&&<button className="danger" type="button" aria-label={event?'Delete event':'Delete task'} onClick={()=>ask(true)}><Trash2 size={20}/></button>}
      <button className="primary" type="submit" data-glass-host=""><Finish tinted/>{task?'Save changes':event?'Add event':t.major?'Add routine':'Add task'}</button></div>}
  </form>
}
export function Settings({state,save,close,day,today,toast}){
  const [ask,setAsk]=useState(false)
  useOutside(ask,'.confirm',()=>setAsk(false))
  const [backup,review]=useState(null)
  const [error,warn]=useState('')
  useOutside(!!backup,'.confirm',()=>review(null))
  useEffect(()=>{
    if(!native?.restore)return
    window.receiveBackup=value=>{
      try{
        const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0))
        review(parseBackup(new TextDecoder().decode(bytes)))
        warn('')
      }catch{pulse(3);warn('Invalid Tymline backup')}
    }
    return ()=>{delete window.receiveBackup}
  },[])
  const pref=p=>save({...state,prefs:{...state.prefs,...p}})
  return <div className="settings">
    <Switch on={state.prefs.full} toggle={full=>pref({full})}>24-hour time</Switch>
    <Switch on={state.prefs.plus} toggle={plus=>pref({plus})}>Hide sample ads</Switch>
    {state.tasks.some(t=>t.starter)&&<>{ask?<Confirm label="Remove sample tasks" cancel={()=>setAsk(false)} action={()=>{
      const tasks=state.tasks.filter(t=>!t.starter)
      save({...state,tasks})
      close();toast('Starter routine removed')
    }}/>:<button className="setting" onClick={()=>setAsk(true)}>Remove sample tasks<ChevronRight size={18}/></button>}</>}
    {native&&<Switch on={state.prefs.haptics!==false} toggle={haptics=>pref({haptics})}>Vibrate on touch</Switch>}
    {native?.backup&&<>
      <button className="setting" onClick={()=>native.backup(JSON.stringify(state))}>Back up my data<ChevronRight size={18}/></button>
      {backup?<><small>Replace current data with {backup.tasks.length} tasks and events, {backup.notes.length} entries and {Object.keys(backup.sleep).length} nights?</small>
        <Confirm label="Replace data" cancel={()=>review(null)} action={()=>{save(backup);close();toast('Backup restored')}}/></>:
        <button className="setting" onClick={()=>{warn('');native.restore()}}>Restore a backup<ChevronRight size={18}/></button>}
      {error&&<small role="alert">{error}</small>}
    </>}
    <small>Stored on this device</small>
  </div>
}

export function Sleep({state,day,save,close}){
  const [deleting,ask]=useState(false)
  useOutside(deleting,'.confirm',()=>ask(false))
  const previous=state.sleep[day]
  const [bed,setBed]=useState(previous?.bed||'23:00'),[wake,setWake]=useState(previous?.wake||'07:00')
  const diff=(minutes(wake)-minutes(bed)+1440)%1440
  return <form noValidate onSubmit={e=>{e.preventDefault();pulse(1);save({...state,sleep:{...state.sleep,[day]:{bed,wake,diff}}});close()}}>
    <p>Wake-up date · {pretty(day)}</p>
    <div className="field-row">
      <TimeField label="Fell asleep" value={minutes(bed)} full={state.prefs.full} onChange={v=>setBed(hhmm(v))}/>
      <TimeField label="Woke up" value={minutes(wake)} full={state.prefs.full} onChange={v=>setWake(hhmm(v))}/>
    </div>
    {deleting?<Confirm label="Slide to remove log" cancel={()=>ask(false)} action={()=>{const sleep={...state.sleep};delete sleep[day];save({...state,sleep});close()}}/>:
      <div className="actions">{previous&&<button className="danger" type="button" onClick={()=>ask(true)}>Remove</button>}
      <button className="primary" data-glass-host="" disabled={!diff}><Finish tinted/>{previous?'Save':'Log'} {duration(diff)}</button></div>}
  </form>
}

export function Insights({now,day,today,state,open,setDay}){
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
    <Card className="metric"><h3>Last 7 days</h3><h2>{planned?done+' of '+planned+(planned===1?' task':' tasks')+' done':'No tasks planned'}</h2>{chart(stats.map(s=>s.count?s.pct:null))}</Card>
    <Card className="metric"><div className="section-title"><h3>Sleep</h3><button onClick={()=>open('sleep')}><Moon size={16}/> {state.sleep[day]?'Edit sleep':'Log sleep'}</button></div>
      <h2>{nights?<>{avg} <small>{nights===1?'1 night':'average · '+nights+' nights'}</small></>:'No sleep logged'}</h2>{chart(sl.map(m=>m||null),true)}</Card>
    <Card className="metric awards"><div className="section-title"><h3>Journal</h3><span><Flame size={18}/> {streak} day streak</span></div>
      <h2>{points} points</h2></Card>
    <Trends {...{state,day,today,now}}/>
    {!state.prefs.plus&&<aside className="sample" data-glass-host=""><Finish/><span>Ad preview</span><button onClick={()=>open('settings')}>Go ad-free</button></aside>}
  </div>
}
