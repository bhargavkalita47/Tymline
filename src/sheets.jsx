import {Pane,Notify,RingKey} from './pieces'
import {Card,Finish,Button,Tabs,Input,Switch} from './components/liquid-glass/finish'
import {Trends} from './stats.jsx'
import {native,pulse,parseBackup} from './mobile.mjs'
import {DateInput,TimeField,useOutside,Confirm} from './controls.jsx'
import {useEffect,useLayoutEffect,useState} from 'react'
import {Check,Trash2,ChevronRight,X,Flame,Moon} from 'lucide-react'
import {randomColor,colors,hhmm,minutes,plan,total,change,pretty,date,range,shift,duration,journalStats,openSlot,weekdays,clock,key} from './model.mjs'

export {Pane as Sheet}
function Preference({on,toggle,children}){
  return <Switch checked={!!on} onChange={toggle} label={children} labelSide="left" theme="dark" color="#488aff"/>
}
function suggest(day,state,len){
  const today=new Date()
  const next=key(today)===day?Math.ceil((today.getHours()*60+today.getMinutes()+1)/5)*5:540
  const slots=plan(state,day)
  if(day===key(today)&&next+len<=1440){
    const busy=slots.filter(t=>t.time!==null&&t.time+t.len>next)
    let start=next
    for(const t of busy){
      if(start+len<=t.time)break
      start=Math.max(start,t.time+t.len)
    }
    return start+len<=1440?start:next
  }
  return openSlot(slots,len)??540
}
export function Form({event,task,day,any,state,save,setDay,toast,close,block,setFilter,rename}){
  const [t,set]=useState(()=>task||{title:'',time:any?null:suggest(day,state,block?60:30),len:block?60:30,major:!!block,notify:false,color:randomColor(),event,days:[],notes:''})
  useEffect(()=>{
    const name=event?'event':t.major?'time block':'task'
    rename((task?'Edit ':'New ')+name)
  },[t.major,event])
  const [from,choose]=useState(day),[scope,apply]=useState(task?.days.length?'one':'new')
  const [error,report]=useState(''),[del,ask]=useState(false)
  useOutside(del,'.confirm',()=>ask(false))
  const [time,remember]=useState(()=>t.time??suggest(day,state,30))
  const patch=p=>{set({...t,...p});report('')}
  const alertMinute=t.time??t.notifyTime??time
  const recurring=task?.days.length>0
  const occurrence=recurring&&scope==='one'
  const days=occurrence?[]:t.days
  function invalid(message){pulse(3);report(message)}
  function commit(remove=false){
    if(!remove){
      if(!t.title.trim())return invalid(event?'Enter an event name.':t.major?'Name your time block.':'Enter a task name.')
      if(!from)return invalid('Pick a date.')
      if(t.time!==null&&(!Number.isFinite(t.time)||!Number.isInteger(+t.len)||t.len<5||t.time+Number(t.len)>1440))return invalid('Choose an end time at least 5 minutes after the start, up to midnight.')
    }
    if(!remove&&t.notify&&!days.length&&!(task?.notify&&from===day&&alertMinute===(task.time??task.notifyTime))&&+new Date(from+'T'+hhmm(alertMinute))<=Date.now())
      return invalid('This notification time has passed. Pick a later time or turn off Notify me.')
    const next=remove?null:{event:event||!!t.major,major:!!t.major,title:t.title.trim(),from,days,time:t.time,len:Number(t.len)||30,color:t.color,notes:t.notes,notify:!!t.notify,notifyTime:alertMinute}
    pulse(1)
    const updated=change(state,day,task,next,scope)
    if(next){
      setFilter('All')
      if(updated.prefs.hidden?.length)updated.prefs={...updated.prefs,hidden:[]}
    }
    save(updated)
    if(next) {
      let target=from
      while(days.length&&!days.includes(date(target).getDay()))target=shift(target,1)
      setDay(target)
    }
    close()
    toast(remove?'Removed from plan':next.time==null?'Saved to Anytime':next.major?'Saved to the outer ring':'Saved to the middle ring')
  }
  return <form noValidate onSubmit={e=>{e.preventDefault();if(!del&&(!e.nativeEvent.submitter||e.nativeEvent.submitter.matches('.primary')))commit()}}>
    {!event&&<Tabs className="plan-tabs" aria-label="Plan type"
      options={[{value:'task',label:'Task'},{value:'block',label:'Time block'},{value:'any',label:'Anytime'}]}
      value={t.major?'block':t.time===null?'any':'task'}
      onValueChange={v=>patch({time:v==='any'?null:time,major:v==='block'})}/>}
    <div className="ring-help">{t.time!==null&&<RingKey index={t.major?0:1}/>}
      {t.major?'Outer ring · Work, school or gym':t.time===null?'Checklist only · No time on the dial':event?'Middle ring · An event has no checkbox':'Middle ring · A walk, call or errand'}</div>
    <Input size="lg" className="w-full" aria-label={event?'Event name':t.major?'Time block name':'Task name'}
      placeholder={event?'Event name':t.major?'Work, school, gym…':'What do you need to do?'} required maxLength={110} value={t.title} onValueChange={title=>patch({title})}/>
    {recurring&&<Tabs className="plan-tabs" aria-label="Edit repeat" value={scope}
      options={[{value:'one',label:'Just this day'},{value:'series',label:'This & following'}]}
      onValueChange={v=>{apply(v);choose(day);ask(false)}}/>}
    <div className="picker-field">Date<DateInput day={from} setDay={choose} disabled={scope==='series'}/></div>
    {t.time!==null&&<><div className="field-row">
      <TimeField label="Start time" value={t.time} full={state.prefs.full} onChange={n=>{remember(n);patch({time:n,len:Math.min(1440-n,t.len>=5?t.len:30)})}}/>
      <TimeField label="End time" value={(t.time+Number(t.len))%1440} full={state.prefs.full} onChange={end=>patch({len:(end||1440)-t.time})}/>
    </div></>}
    <Notify on={t.notify} change={notify=>patch({notify})} detail={t.time==null?'At a time you choose':'At the start · '+clock(t.time,state.prefs.full)}>
      {t.time===null&&<TimeField label="Notify at" value={alertMinute} full={state.prefs.full} onChange={notifyTime=>patch({notifyTime})}/>}
    </Notify>
    {!occurrence&&<div><small className="repeat-hint">{days.length?'Repeat every week':'Repeat weekly · optional'}</small><div className="days" aria-label="Repeat weekly">{[1,2,3,4,5,6,0].map(i=><button type="button" key={i} data-glass-host="" aria-label={'Repeat '+weekdays[i]} aria-pressed={days.includes(i)} onClick={()=>patch({days:days.includes(i)?days.filter(n=>n!==i):[...days,i]})}><Finish tinted={days.includes(i)}/>{weekdays[i].slice(0,2)}</button>)}</div></div>}
    <details className="extras" open={!!task?.notes}><summary><span style={{background:colors[t.color]}}/>Colour and notes</summary>
    <div className="palette">{colors.map((c,i)=><button type="button" aria-pressed={t.color===i} aria-label={['Lime','Violet','Orange','Blue','Pink','Mint','Yellow'][i]} key={c} style={{background:c}} onClick={()=>patch({color:i})}>{t.color===i&&<Check size={18}/>}</button>)}</div>
    <label>Notes<Card className="note-field"><textarea placeholder="Optional details" rows={2} value={t.notes} onChange={e=>patch({notes:e.target.value})}/></Card></label></details>
    {error&&<p role="alert" className="warn">{error}</p>}
    {del?<Confirm label={scope==='series'?'Remove future tasks':event?'Slide to delete event':'Slide to delete task'} cancel={()=>ask(false)} action={()=>commit(true)}/>:
    <div className="actions">{task&&<Button className="danger" type="button" aria-label={event?'Delete event':t.major?'Delete time block':'Delete task'} onClick={()=>ask(true)}><Trash2 size={20}/></Button>}
      <button className="primary" type="submit" data-glass-host=""><Finish tinted/>{task?'Save changes':event?'Add event':t.major?'Add time block':'Add task'}</button></div>}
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
    <Preference on={state.prefs.full} toggle={full=>pref({full})}>24-hour time</Preference>
    <Preference on={state.prefs.plus} toggle={plus=>pref({plus})}>Hide sample ads</Preference>
    {state.tasks.some(t=>t.starter)&&<>{ask?<Confirm label="Remove sample tasks" cancel={()=>setAsk(false)} action={()=>{
      const tasks=state.tasks.filter(t=>!t.starter)
      save({...state,tasks})
      close();toast('Starter routine removed')
    }}/>:<Button className="setting" onClick={()=>setAsk(true)}>Remove sample tasks<ChevronRight size={18}/></Button>}</>}
    {native&&<Preference on={state.prefs.haptics!==false} toggle={haptics=>pref({haptics})}>Vibrate on touch</Preference>}
    {native?.openAlerts&&<Button className="setting" onClick={()=>native.openAlerts()}>Phone notifications<ChevronRight size={18}/></Button>}
    {native?.precise&&!native.precise()&&<>
      <Button className="setting" onClick={()=>native.openTiming()}>Allow precise reminders<ChevronRight size={18}/></Button>
      <small>Android may delay alerts until you allow Alarms &amp; reminders.</small>
    </>}
    {native?.backup&&<>
      <Button className="setting" onClick={()=>native.backup(JSON.stringify(state))}>Back up my data<ChevronRight size={18}/></Button>
      {backup?<><small>Replace current data with {backup.tasks.length} tasks and events, {backup.notes.length} entries and {Object.keys(backup.sleep).length} nights?</small>
        <Confirm label="Replace data" cancel={()=>review(null)} action={()=>{save(backup);close();toast('Backup restored')}}/></>:
        <Button className="setting" onClick={()=>{warn('');native.restore()}}>Restore a backup<ChevronRight size={18}/></Button>}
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
      <div className="actions">{previous&&<Button className="danger" type="button" onClick={()=>ask(true)}>Remove</Button>}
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
    {!state.prefs.plus&&<Card className="sample"><span>Ad preview</span><button onClick={()=>open('settings')}>Go ad-free</button></Card>}
  </div>
}
