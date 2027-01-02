import {Palette,NotesField} from './pieces'
import {GlassSlideToConfirm} from './components/liquid-glass/glass-slide-to-confirm'
import {useDraft,KeepDraft,clearDrafts} from './drafts'
import {FormError,Pane,Notify,RingKey} from './pieces'
import {Card,Finish,Button,Tabs,Input,Switch} from './components/liquid-glass/finish'
import {Trends} from './stats.jsx'
import {native,pulse,parseBackup} from './mobile.mjs'
import {DateInput,TimeField,useOutside,Confirm} from './controls.jsx'
import {useEffect,useState} from 'react'
import {Check,Trash2,ChevronRight,Flame,Moon} from 'lucide-react'
import {repeatConflict,restoreDate,spanMinutes,clock,randomColor,hhmm,minutes,plan,total,change,pretty,date,range,shift,duration,journalStats,openSlot,weekdays,key} from './model.mjs'

export {Pane as Sheet}
function Preference({on,toggle,children}){
  return <Switch stableTrack checked={!!on} onChange={toggle} label={children} labelSide="left" theme="dark" color="#488aff"/>
}
function suggest(day,state,len){
  const today=new Date()
  const next=key(today)===day?Math.ceil((today.getHours()*60+today.getMinutes()+1)/5)*5:540
  const slots=plan(state,day)
  if(day===key(today)&&next+len>1440)return next<1440?next:Math.min(1439,today.getHours()*60+today.getMinutes()+1)
  if(day===key(today)){
    const busy=slots.filter(t=>!t.openEnd&&t.time!==null&&t.time+t.len>next)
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
  const draft=useDraft([day,task?.id||(block?'block':event?'event':any?'any':'task')].join('.'),task)
  const resume=draft.resume
  const [initial]=useState(()=>task||{title:'',time:any?null:suggest(day,state,block?60:30),len:block?60:30,major:!!block,notify:false,color:randomColor(),event,days:[],notes:''})
  const [t,set]=useState(resume?.t??initial)
  const [presets,showPresets]=useState(false)
  const [lastDate,setLast]=useState(resume?resume.lastDate:(task?.until?shift(task.until,-1):null))
  useEffect(()=>{
    const name=event?'event':t.major?'time block':'task'
    rename((task?'Edit ':'New ')+name)
  },[t.major,event])
  const [from,choose]=useState(resume?.from??day),[scope,apply]=useState(resume?.scope??(task?.days.length?'one':'new'))
  const [error,report]=useState(''),[del,ask]=useState(false)
  useOutside(del,'.confirm',()=>ask(false))
  const [time,remember]=useState(()=>resume?.time??t.time??suggest(day,state,30))
  const patch=p=>{
    const next={...t,...p}
    if((next.time!==t.time&&p.startedAt===undefined)||!next.openEnd||p.days?.length)delete next.startedAt
    set(next);report('')
  }
  const [savedLen,keepLen]=useState(resume?.savedLen||(t.len||30))
  const [fixedEnd,pin]=useState(resume?.fixedEnd??null)
  const now=new Date()
  const nameError=error&&!t.title.trim()
  const [attempt,retry]=useState(0)
  const startNow=()=>{
    const stamp=new Date()
    if(key(stamp)!==from){retry(v=>v+1);return invalid('Choose today to start now.')}
    if(!t.title.trim())retry(v=>v+1)
    commit(false,{...t,time:stamp.getHours()*60+stamp.getMinutes(),len:0,openEnd:true,startedAt:+stamp,notify:false})
  }
  const alertMinute=t.time??t.notifyTime??time
  const recurring=task?.days.length>0
  const occurrence=recurring&&scope==='one'
  const laterSeries=task?.until&&state.tasks.some(v=>v.id!==task.id&&v.days.length&&(v.seriesId||v.id)===(task.seriesId||task.id)&&v.from>=task.until)
  const days=occurrence?[]:t.days
  const conflict=days.length&&t.title.trim()?repeatConflict(task?{...state,tasks:state.tasks.filter(v=>(v.seriesId||v.id)!==(task.seriesId||task.id))}:state,{...t,from,days,event:event||!!t.major}):null
  const skipped=!task&&conflict?.restore
  function restore(){
    const updated=restoreDate(state,from,skipped)
    draft.clear();save(updated)
    setDay(from)
    setFilter('All')
    close()
    toast('Restored this date')
  }
  function invalid(message){pulse(3);report(message)}
  function commit(remove=false,plan=t){
    const t=plan
    const alertMinute=t.time??t.notifyTime??time
    if(!remove){
      if(!t.title.trim())return invalid(event?'Enter an event name.':t.major?'Name your time block.':'Enter a task name.')
      if(!from)return invalid('Pick a date.')
      if(t.time!==null&&!t.openEnd&&(!Number.isFinite(t.time)||!Number.isInteger(+t.len)||t.len<1||t.len>1440))return invalid('Choose different times at least a minute apart.')
    }
    if(!remove&&days.length&&lastDate){
      let first=from
      while(!days.includes(date(first).getDay()))first=shift(first,1)
      if(first>lastDate)return invalid('Choose an end date on or after the first repeat.')
    }
    if(!remove&&conflict)return invalid(skipped?'Use Restore to bring back the original shift.':'This repeat overlaps an existing schedule. Edit the existing plan or change the time or days.')
    if(!remove&&t.notify&&!days.length&&!(task?.notify&&from===day&&alertMinute===(task.time??task.notifyTime))&&+new Date(from+'T'+hhmm(alertMinute))<=Date.now())
      return invalid('This notification time has passed. Pick a later time or turn off Notify me.')
    const next=remove?null:{event:event||!!t.major,major:!!t.major,title:t.title.trim(),from,days,time:t.time,openEnd:t.time!==null&&!!t.openEnd,len:t.time!==null&&t.openEnd?0:Number(t.len)||savedLen,color:t.color,notes:t.notes,notify:!!t.notify,notifyTime:alertMinute}
    if(next&&t.startedAt&&next.openEnd&&!days.length&&from===key(new Date(t.startedAt))){
      if(Date.now()-t.startedAt>86400000&&!task?.startedAt)return invalid('This start is more than a day old. Choose a new time.')
      next.startedAt=t.startedAt
    }
    if(next?.days.length&&laterSeries&&scope==='series'&&(!lastDate||lastDate>=task.until))
      return invalid('This repeat already has later changes. Choose an earlier end date.')
    draft.clear()
    // Opening and saving an unchanged occurrence must not detach it.
    if(occurrence&&next&&from===day&&next.title===task.title&&next.time===task.time&&
      next.startedAt===task.startedAt&&next.len===task.len&&next.color===task.color&&next.notes===task.notes&&
      next.event===!!task.event&&next.major===!!task.major&&next.notify===!!task.notify&&
      (!next.notify||alertMinute===(task.time??task.notifyTime)))return close()
    pulse(1)
    const action=del==='stop'?'series':scope
    const updated=change(state,day,task,next,action)
    if(next){
      setFilter('All')
      if(days.length){
        const saved=updated.tasks.at(-1)
        if(lastDate)saved.until=shift(lastDate,1)
        else delete saved.until
      }
    }
    save(updated)
    if(next) {
      let target=from
      while(days.length&&!days.includes(date(target).getDay()))target=shift(target,1)
      setDay(target)
    }
    close()
    if(next){
      const ring=next.major?0:1
      if(next.time!==null&&state.prefs.hidden?.includes(ring)){
        toast('Saved in a hidden ring',null,null,{label:'Show',run:()=>save(s=>({...s,prefs:{...s.prefs,hidden:s.prefs.hidden.filter(i=>i!==ring)}}))})
      }else if(task||next.startedAt)toast(next.startedAt?'Started':'Changes saved',updated,state)
    }
    if(remove)toast(action==='series'?'Repeat ended':'Removed',updated,state)
  }
  return <form className="edit-form" noValidate onSubmit={e=>{e.preventDefault();if(!del&&(!e.nativeEvent.submitter||e.nativeEvent.submitter.matches('.primary')))commit()}}>
    <div className="form-fields">
    <KeepDraft draft={draft} data={{t,from,scope,time,fixedEnd,savedLen,lastDate}} reset={()=>{set(initial);choose(day);apply(task?.days.length?'one':'new');pin(null);keepLen(initial.len||30);remember(initial.time??suggest(day,state,30));setLast(task?.until?shift(task.until,-1):null);report('')}}/>
    {event&&<Tabs className="plan-tabs" aria-label="Event time" value={t.time===null?'any':'timed'}
      options={[{value:'timed',label:'Timed'},{value:'any',label:'Anytime'}]}
      onValueChange={v=>patch({time:v==='any'?null:time})}/>}
    {!event&&<Tabs className="plan-tabs" aria-label="Plan type"
      options={[{value:'task',label:'Task',icon:<RingKey index={1}/>,'aria-label':'Task, middle ring'},{value:'block',label:'Time block',icon:<RingKey index={0}/>,'aria-label':'Time block, outer ring'},{value:'any',label:'Anytime','aria-label':'Anytime, no ring'}]}
      value={t.major?'block':t.time===null?'any':'task'}
      onValueChange={v=>patch({time:v==='any'?null:time,major:v==='block'})}/>}
    <Input size="lg" className="w-full" aria-label={event?'Event name':t.major?'Time block name':'Task name'}
      placeholder="Name" required aria-invalid={!!nameError} aria-describedby={nameError?"name-error":undefined} maxLength={110} value={t.title} onValueChange={title=>patch({title})}/>
    {nameError&&<FormError name>{error}</FormError>}
    <NotesField value={t.notes} change={notes=>patch({notes})}/>
    {recurring&&<Tabs className="plan-tabs" aria-label="Edit repeat" value={scope}
      options={[{value:'one',label:'Just this day'},{value:'series',label:'This & following'}]}
      onValueChange={v=>{apply(v);choose(day);ask(false)}}/>}
    <div className="picker-field">Date<DateInput day={from} setDay={choose} disabled={scope==='series'}/></div>
    {t.time!==null&&<><div className="field-row">
      <TimeField label="Start" value={t.time} full={state.prefs.full} onChange={n=>{remember(n);patch({time:n,len:t.openEnd?0:fixedEnd===null?t.len:spanMinutes(n,fixedEnd)})}}/>
      {t.openEnd?<div className="picker-field">End<button type="button" className="picker-value" data-glass-host="" onClick={()=>patch({openEnd:false,len:savedLen})}><Finish field/>Add end</button></div>:<TimeField label="End" value={(t.time+Number(t.len))%1440} full={state.prefs.full} onChange={end=>{pin(end);patch({len:spanMinutes(t.time,end)})}}/>}
    </div>
    </>}
    {t.time!==null&&!t.openEnd&&t.time+t.len>=1440&&<small className="repeat-hint">Ends next day · {duration(t.len)}</small>}
    <div className="time-options">
    <Notify on={t.notify} change={notify=>patch({notify})} detail={t.notify&&t.time!=null?'At start':undefined}>
      {t.time===null&&<TimeField label="Notify at" value={alertMinute} full={state.prefs.full} onChange={notifyTime=>patch({notifyTime})}/>}
    </Notify>
    <div className="time-tools">
      {t.time!==null&&<button type="button" aria-pressed={!!t.openEnd} onClick={()=>{
        if(t.len)keepLen(t.len)
        pin(null)
        patch({openEnd:!t.openEnd,len:t.openEnd?savedLen:0})
      }}>{t.openEnd&&<Check size={16}/>}No end time</button>}

    </div>
    </div>
    {!occurrence&&<div><div className="repeat-top"><small className="repeat-hint">Repeat weekly</small><button type="button" aria-expanded={presets} onClick={()=>showPresets(!presets)}>{presets?'Close':'Presets'}</button></div>
    {presets&&<div className="preset-row">{[['Daily',[1,2,3,4,5,6,0]],['Mon–Fri',[1,2,3,4,5]],['Mon–Sat',[1,2,3,4,5,6]],['Weekend',[6,0]],['Never',[]]].map(([name,values])=><button type="button" key={name} onClick={()=>{patch({days:values});showPresets(false);if(!values.length)setLast(null)}}>{name}</button>)}</div>}
    <div className="days"  aria-label="Repeat weekly">{[1,2,3,4,5,6,0].map(i=><button type="button" key={i} data-glass-host="" aria-label={'Repeat '+weekdays[i]} aria-pressed={days.includes(i)} onClick={()=>patch({days:days.includes(i)?days.filter(n=>n!==i):[...days,i]})}><Finish tinted={days.includes(i)}/>{weekdays[i].slice(0,2)}</button>)}</div></div>}
    {!!days.length&&<div className="repeat-end">{lastDate?<><DateInput day={lastDate} setDay={setLast}>Ends {pretty(lastDate)}</DateInput><button type="button" onClick={()=>setLast(null)}>Clear</button></>:<button type="button" onClick={()=>setLast(shift(from,28))}>Set end date</button>}</div>}
    <Palette value={t.color} choose={i=>patch({color:i})}/>
    {error&&!nameError&&<FormError>{error}</FormError>}
    {skipped&&<button type="button" className="primary" onClick={restore} data-glass-host=""><Finish tinted/>Restore {pretty(from,{month:'short',day:'numeric'})} · {skipped.time==null?'Anytime':clock(skipped.time,state.prefs.full)+(skipped.openEnd?'':' · '+duration(skipped.len))}</button>}
    {(recurring||task?.seriesId&&state.tasks.some(v=>v.days.length&&(v.seriesId||v.id)===task.seriesId&&(!v.until||v.until>day)))&&!del&&<button type="button" className="cancel-slide" style={{width:'100%',color:'#ff9090',padding:10}} onClick={()=>ask('stop')}>End repeat from {pretty(day)}</button>}
    </div>
    <div className="form-footer">
    {!task&&!del&&from===key(now)&&!days.length&&!t.done&&!t.startedAt&&<div className="confirm-track start-slide">
      <GlassSlideToConfirm key={attempt} size="md" hint={false} shimmer={false} onConfirm={startNow} pendingLabel="Starting" successLabel="Started">Slide to start now</GlassSlideToConfirm>
    </div>}
    {del?<Confirm label={del==='stop'||scope==='series'?'Delete from '+pretty(day)+' onward':recurring?'Only '+pretty(day):event?'Slide to delete event':'Slide to delete task'} cancel={()=>ask(false)} action={()=>commit(true)}/>:
    <div className="actions">{task&&<Button className="danger" type="button" aria-label={event?'Delete event':t.major?'Delete time block':'Delete task'} onClick={()=>ask(true)}><Trash2 size={20}/></Button>}
      <button className="primary" type="submit" data-glass-host=""><Finish tinted/>{task?'Save':'Add'}</button></div>}
    </div>
  </form>
}
export function Settings({state,save,restore,close,day,today,toast}){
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
    <Preference on={state.prefs.quiet} toggle={quiet=>pref({quiet})}>Reduce motion</Preference>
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
      <small>Android may delay alerts without permission.</small>
    </>}
    {native?.backup&&<>
      <Button className="setting" onClick={()=>{
        const data=JSON.stringify(state)
        if(new Blob([data]).size>16777216)return warn('Backup exceeds the 16 MB restore limit.')
        warn('');native.backup(data)
      }}>Back up my data<ChevronRight size={18}/></Button>
      <small>Unlocked entries are readable in backups. Locked entries require this installation.</small>
      {backup?<><small>Replace current data with {backup.tasks.length} tasks and events, {backup.notes.length} entries, {Object.keys(backup.sleep).length} nights, {backup.activities?.length||0} activities and {backup.marks?.length||0} payments or reminders?</small>
        <Confirm label="Replace data" cancel={()=>review(null)} action={()=>{if(state.notes.some(n=>n.sealed&&!backup.notes.some(b=>b.id===n.id&&b.sealed===n.sealed))){warn('Remove locks from affected entries before replacing them.');review(null);return}
          clearDrafts();restore(backup);close();toast('Backup restored')}}/></>:
        <Button className="setting" onClick={()=>{warn('');native.restore()}}>Restore a backup<ChevronRight size={18}/></Button>}
      {error&&<small role="alert">{error}</small>}
    </>}
  </div>
}

export function Sleep({state,day,save,close,toast}){
  const [deleting,ask]=useState(false)
  useOutside(deleting,'.confirm',()=>ask(false))
  const previous=state.sleep[day]
  const [bed,setBed]=useState(previous?.bed||'23:00'),[wake,setWake]=useState(previous?.wake||'07:00')
  const diff=(minutes(wake)-minutes(bed)+1440)%1440
  return <form className="edit-form" noValidate onSubmit={e=>{e.preventDefault();if(!diff||deleting)return;pulse(1);save({...state,sleep:{...state.sleep,[day]:{bed,wake,diff}}});close()}}>
    <div className="form-fields">
    <p>Wake-up date · {pretty(day)}</p>
    <div className="field-row">
      <TimeField label="Fell asleep" value={minutes(bed)} full={state.prefs.full} onChange={v=>setBed(hhmm(v))}/>
      <TimeField label="Woke up" value={minutes(wake)} full={state.prefs.full} onChange={v=>setWake(hhmm(v))}/>
    </div>
    {!diff&&<small className="warn" role="alert">Choose different sleep and wake times.</small>}
    </div><div className="form-footer">
    {deleting?<Confirm label="Slide to remove log" cancel={()=>ask(false)} action={()=>{const sleep={...state.sleep};delete sleep[day];const next={...state,sleep};save(next);close();toast('Sleep removed',next,state)}}/>:
      <div className="actions">{previous&&<Button className="danger" type="button" onClick={()=>ask(true)}>Remove</Button>}
      <button className="primary" data-glass-host="" disabled={!diff}><Finish tinted/>{previous?'Save':'Log'} {duration(diff)}</button></div>}
    </div>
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
    <Card className="metric"><h3>{day===today?'Last 7 days':'7 days ending '+pretty(day,{month:'short',day:'numeric'})}</h3><h2>{planned?done+' of '+planned+(planned===1?' task':' tasks')+' done':'No tasks planned'}</h2>{chart(stats.map(s=>s.count?s.pct:null))}</Card>
    <Card className="metric"><div className="section-title"><h3>Sleep</h3><button onClick={()=>open('sleep')}><Moon size={16}/> {state.sleep[day]?'Edit sleep':'Log sleep'}</button></div>
      <h2>{nights?<>{avg} <small>{nights===1?'1 night':'average · '+nights+' nights'}</small></>:'No sleep logged'}</h2>{chart(sl.map(m=>m||null),true)}</Card>
    <Card className="metric awards"><div className="section-title"><h3>Journal</h3><span><Flame size={18}/> {streak} day streak</span></div>
      <h2>{points} points</h2></Card>
    <Trends {...{state,day,today,now}}/>
    {!state.prefs.plus&&<Card className="sample"><span>Ad preview</span><button onClick={()=>open('settings')}>Go ad-free</button></Card>}
  </div>
}
