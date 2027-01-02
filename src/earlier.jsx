import {useBatches} from './batches'
import {useMemo,useState} from 'react'
import {change,occurs,pretty,record,shift,elapsedPlan} from './model.mjs'
import {Card} from './components/liquid-glass/finish'
import {useMotion} from './motion'

// A missed routine must not generate an endless queue. Only surface one-off tasks.
export function Earlier({state,today,day,now,save,toast,setDay,filter}){
  // Eligibility and order do not change when a checkbox is toggled.
  const candidates=useMemo(()=>{
    const yesterday=shift(today,-1)
    return state.tasks.filter(t=>!t.days.length&&!t.event&&t.from<today&&
      !t.dismissed&&occurs(state,t,t.from)&&
      !(t.time!=null&&t.time+t.len>1440&&t.from===yesterday))
      .sort((a,b)=>b.from.localeCompare(a.from))
  },[today,state.tasks,state.skip])
  const list=useMemo(()=>candidates.filter(t=>!(state.log[t.from]?.[t.id]>=1)&&
    !(t.startedAt&&elapsedPlan(t.from,t,now))),[candidates,state.log,now])
  const [expanded,setExpanded]=useState(false)
  const [limit,more]=useBatches(expanded?list.length:0,today)
  const ref=useMotion(list.length)
  if(!list.length||day!==today||filter!=='All')return null
  function act(t,type){
    let next
    if(type==='Done')next=record(state,t.from,t.id,1)
    else if(type==='Today')next=change(state,t.from,t,{...t,from:today,time:null,openEnd:false,len:t.len||30,startedAt:undefined,notify:false},'one')
    else next={...state,tasks:state.tasks.map(v=>v===t?{...v,dismissed:true}:v)}
    save(next)
    toast(type==='Today'?'Moved to Anytime':type==='Done'?'Task completed':'Dismissed',next,state)
  }
  return <details className="earlier" ref={ref} onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary>{list.length} unfinished from earlier</summary>
    {expanded&&list.slice(0,limit).map(t=><Card className="earlier-row" key={t.id}>
      <button onClick={()=>setDay(t.from)}><strong>{t.title}</strong><small>{pretty(t.from)}</small></button>
      <div>{['Done','Today','Dismiss'].map(label=><button key={label} onClick={()=>act(t,label)}>{label}</button>)}</div>
    </Card>)}
    {expanded&&more}
  </details>
}
