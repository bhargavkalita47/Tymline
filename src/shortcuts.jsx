import {Clock4,CalendarPlus,Copy,PenLine,SkipForward} from 'lucide-react'
import {ChoiceCard} from './pieces'
import {change,shift,occurs} from './model.mjs'
import {pulse} from './mobile.mjs'

export function Shortcuts({task,day,state,save,setDay,close,open,toast}){
  if(!task)return null
  const tomorrow=shift(day,1)
  function move(delta,copy=false){
    const sum=task.time==null?null:task.time+delta
    const from=delta===1440||sum>=1440?tomorrow:day
    const time=sum==null?null:sum%1440
    if(from!==day&&task.days.length&&occurs(state,task,from)&&time===task.time){
      toast('Already on tomorrow’s schedule')
      close()
      return
    }
    const {id,seriesId,on,source,carry,startedAt,dismissed,...data}=task
    const next={...data,from,time,days:[],notifyTime:time??task.notifyTime}
    const updated=change(state,day,copy?null:task,next,'one')
    save(updated);setDay(from);close();pulse(1)
    toast(copy?'Copied to tomorrow':from===day?'Time changed':'Moved to tomorrow',updated,state)
  }
  function skip(){
    const updated=change(state,day,task,null,'one')
    save(updated);close();toast('Skipped this date',updated,state)
  }
  const choices=[
    [PenLine,'Edit',()=>open('edit',task.id)],
    ...(task.time!=null?[[Clock4,'15 minutes later',()=>move(15)],[Clock4,'30 minutes later',()=>move(30)]]:[]),
    [CalendarPlus,'Move to tomorrow',()=>move(1440)],
    ...(task.days.length?[[SkipForward,'Skip this date',skip]]:[[Copy,'Copy to tomorrow',()=>move(1440,true)]])
  ]
  return <div className="add-choices quick-actions">{choices.map(([Icon,label,run])=>
    <ChoiceCard key={label}><button onClick={run}><span className="kind-icon"><Icon size={20}/></span><strong>{label}</strong></button></ChoiceCard>
  )}</div>
}
