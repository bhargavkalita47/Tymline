import {Palette,NotesField} from './pieces'
import {Input,Button,Finish} from './components/liquid-glass/finish'
import {useState,useEffect,useRef} from 'react'
import {Play,Square,Trash2,X} from 'lucide-react'
import {begin,finish} from './life.mjs'
import {native,pulse} from './mobile.mjs'
import {key,pad,duration} from './model.mjs'
import {DateInput,TimeField,Confirm,useOutside} from './controls.jsx'

export function Hub({children,state,save,toast,setFilter}){
  const button=useRef()
  const [ready,arm]=useState(false)
  const [now,set]=useState(Date.now)
  const live=state.running
  useEffect(()=>{
    if(!live)return
    const screen=button.current?.closest('main')
    let timer
    const pause=()=>clearTimeout(timer)
    function update(){
      clearTimeout(timer)
      if(document.hidden||!screen?.isConnected)return
      set(Date.now())
      timer=setTimeout(update,1000-(Date.now()-live.start)%1000)
    }
    update()
    document.addEventListener('visibilitychange',update)
    screen?.addEventListener('pause-screen',pause)
    screen?.addEventListener('resume-screen',update)
    return ()=>{
      pause()
      document.removeEventListener('visibilitychange',update)
      screen?.removeEventListener('pause-screen',pause)
      screen?.removeEventListener('resume-screen',update)
    }
  },[live])
  useEffect(()=>{if(ready){const timer=setTimeout(()=>arm(false),8000);return ()=>clearTimeout(timer)}},[ready])
  useOutside(ready,'.hub.recorder',()=>arm(false))
  const seconds=live?Math.max(0,Math.floor((now-live.start)/1000)):0
  function tap(){
    if(live){
      pulse(1)
      setFilter('All')
      const end=native?.finished?.(live.id)||Date.now()
      const updated=finish(state,end)
      save(updated)
    }else if(ready){
      pulse(1)
      native?.permission?.()
      setFilter('All')
      save({...state,running:begin()})
      arm(false)
    }else{pulse(2);arm(true)}
  }
  if(ready&&!live)return <div className="hub recorder armed">
    <button className="start-record" aria-label="Start activity" onClick={tap}><Play size={24} fill="currentColor"/>Start activity</button>
    <Button className="cap cancel-timer" aria-label="Cancel timer" onClick={()=>arm(false)}><X size={17}/></Button>
  </div>
  return <button ref={button} className="hub recorder" aria-label={live?'Finish activity':'Current time, record activity'} onClick={tap}>
    {live?<><div className="elapsed">{[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':')}</div><Square size={20} fill="currentColor"/>Stop</>:children}
  </button>
}
const minutesOf=d=>d.getHours()*60+d.getMinutes()
export function ActivityForm({task,state,save,close,setDay,toast}){
  const [row,set]=useState(task),[del,ask]=useState(false)
  const field=(name,label)=>{
    const date=new Date(row[name])
    const patch=d=>set({...row,[name]:+d})
    return <div className="field-row">
      <div className="picker-field">{label} date<DateInput day={key(date)} setDay={d=>{date.setFullYear(...d.split('-').map((n,i)=>Number(n)-(i===1?1:0)));patch(date)}}/></div>
      <TimeField label={label} full={state.prefs.full} value={minutesOf(date)} onChange={m=>{date.setHours(Math.floor(m/60),m%60,0,0);patch(date)}}/>
    </div>
  }
  function commit(remove){
    const {id,start,end,title,color}=row
    const updated={...state,activities:state.activities.flatMap(t=>t.id!==id?[t]:remove?[]:[{...t,id,start,end,notes:row.notes,title:title.trim()||'Activity',color}])}
    save(updated)
    if(remove)toast('Activity deleted',updated,state)
    if(!remove)setDay(key(new Date(start)))
    close()
  }
  return <form className="edit-form" onSubmit={e=>{e.preventDefault();if(!del&&row.end>row.start)commit(false)}}>
    <div className="form-fields">
    <Input className="w-full" size="lg" aria-label="Activity name" value={row.title} maxLength={110} onValueChange={title=>set({...row,title})}/>
    <NotesField value={row.notes} change={notes=>set({...row,notes})}/>
    {field('start','Start')}{field('end','End')}
    <small>{row.end>row.start?duration(Math.floor((row.end-row.start)/60000))+' '+Math.floor((row.end-row.start)/1000%60)+'s':'End must be after start'}</small>
    <Palette value={row.color} choose={i=>set({...row,color:i})}/>
    </div><div className="form-footer">
    {del?<Confirm label="Slide to delete activity" cancel={()=>ask(false)} action={()=>commit(true)}/>:<div className="actions"><Button type="button" className="danger" aria-label="Delete activity" onClick={()=>ask(true)}><Trash2 size={20}/></Button><button disabled={row.end<=row.start} className="primary" data-glass-host=""><Finish tinted/>Save</button></div>}
    </div>
  </form>
}
