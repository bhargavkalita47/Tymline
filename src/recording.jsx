import {Input,Button,Finish} from './components/liquid-glass/finish'
import {useState,useEffect} from 'react'
import {Play,Square,Trash2,Check,X} from 'lucide-react'
import {begin,finish} from './life.mjs'
import {native,pulse} from './mobile.mjs'
import {colors,key,pad,duration} from './model.mjs'
import {DateInput,TimeField,Confirm,useOutside} from './controls.jsx'

export function Hub({children,state,save,toast}){
  const [ready,arm]=useState(false)
  const [now,set]=useState(Date.now)
  const live=state.running
  useEffect(()=>{
    if(!live)return
    let timer
    function update(){
      clearTimeout(timer)
      if(document.hidden)return
      set(Date.now())
      timer=setTimeout(update,1000-(Date.now()-live.start)%1000)
    }
    update()
    document.addEventListener('visibilitychange',update)
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',update)}
  },[live])
  useEffect(()=>{if(ready){const timer=setTimeout(()=>arm(false),8000);return ()=>clearTimeout(timer)}},[ready])
  useOutside(ready,'.hub.recorder',()=>arm(false))
  const seconds=live?Math.max(0,Math.floor((now-live.start)/1000)):0
  function tap(){
    if(live){
      pulse(1)
      save(s=>finish(s,native?.finished?.(live.id)||Date.now()))
      toast('Activity saved')
    }else if(ready){
      pulse(1)
      native?.permission?.()
      save({...state,running:begin()})
      arm(false)
    }else{pulse(2);arm(true)}
  }
  if(ready&&!live)return <div className="hub recorder armed">
    <button className="start-record" aria-label="Start activity" onClick={tap}><Play size={24} fill="currentColor"/>Start activity</button>
    <Button className="cap cancel-timer" aria-label="Cancel timer" onClick={()=>arm(false)}><X size={17}/></Button>
  </div>
  return <button className="hub recorder" aria-label={live?'Finish activity':'Current time, record activity'} onClick={tap}>
    {live?<><div className="elapsed">{[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':')}</div><Square size={20} fill="currentColor"/>Stop</>:children}
  </button>
}
const minutesOf=d=>d.getHours()*60+d.getMinutes()
export function ActivityForm({task,state,save,close,setDay}){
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
    save(s=>({...s,activities:s.activities.flatMap(t=>t.id!==id?[t]:remove?[]:[{id,start,end,title:title.trim()||'Activity',color}])}))
    if(!remove)setDay(key(new Date(start)))
    close()
  }
  return <form onSubmit={e=>{e.preventDefault();if(row.end>row.start)commit(false)}}>
    <Input className="w-full" size="lg" aria-label="Activity name" value={row.title} maxLength={110} onValueChange={title=>set({...row,title})}/>
    {field('start','Start')}{field('end','End')}
    <small>{row.end>row.start?duration(Math.floor((row.end-row.start)/60000))+' '+Math.floor((row.end-row.start)/1000%60)+'s':'End must be after start'}</small>
    <div className="palette">{colors.map((c,i)=><button key={c} type="button" aria-label={c} style={{background:c}} onClick={()=>set({...row,color:i})}>{row.color===i&&<Check size={18}/>}</button>)}</div>
    {del?<Confirm label="Slide to delete activity" cancel={()=>ask(false)} action={()=>commit(true)}/>:<div className="actions"><Button type="button" className="danger" aria-label="Delete activity" onClick={()=>ask(true)}><Trash2 size={20}/></Button><button disabled={row.end<=row.start} className="primary" data-glass-host=""><Finish tinted/>Save changes</button></div>}
  </form>
}
