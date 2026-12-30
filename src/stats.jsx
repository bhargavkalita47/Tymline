import {Card,Tabs} from './components/liquid-glass/finish'
import {useMemo,useState} from 'react'
import {report,rings,amount} from './life.mjs'
import {colors,pretty,duration,shift,month} from './model.mjs'
const fmt=m=>m>0&&m<1?Math.round(m*60)+'s':duration(Math.round(m))
export function Trends({state,day,today,now}){
  const [period,choose]=useState('Week')
  const [r,prev]=useMemo(()=>{
    const prior=period==='Day'?shift(day,-1):period==='Week'?shift(day,-7):month(day,period==='Month'?-1:-12)
    return [day,prior].map(d=>report(state,d,today,period,+now))
  },[state,day,today,period,now])
  const bills=(name,rows)=><div className="life-line">{name} · {rows.length}<span>{amount(rows.reduce((sum,b)=>sum+Number((b.paid?b.paid.amount:b.e.amount)||0),0))}{rows.some(b=>!(b.paid?b.paid.amount:b.e.amount))?' + unspecified':''}</span></div>
  const bar=(title,n,color,max)=><div style={{'--tone':color}}><div className="life-line"><span>{title}</span>{fmt(n)}</div><div className="measure"><i style={{width:100*n/Math.max(max,1)+'%'}}/></div></div>
  const max=Math.max(r.planned,r.actual)
  return <Card className="metric trends">
    <Tabs className="plan-tabs" aria-label="Report period" size="sm" options={['Day','Week','Month','Year'].map(value=>({value,label:value}))} value={period} onValueChange={choose}/>
    <h3>{pretty(r.first,{month:'short',day:'numeric'})}{r.first!==r.last?' – '+pretty(r.last,{month:'short',day:'numeric',year:'numeric'}):''}</h3>
    {bar('Planned',r.planned,'var(--accent)',max)}
    {bar('Recorded',r.actual,'#ad9aff',max)}
    <p>{fmt(r.free)} unallocated · {fmt(r.missing)} elapsed without a recording</p>
    <p>Previous {period.toLowerCase()} · {fmt(prev.planned)} planned, {fmt(prev.actual)} recorded</p>
    {r.actual>0&&prev.actual>0&&<p>You recorded {fmt(Math.abs(r.actual-prev.actual))} {r.actual>=prev.actual?'more':'less'} than in the previous {period.toLowerCase()}.</p>}
    {r.accuracy!==null&&<p>{r.accuracy}% estimate accuracy for matching names on the same day</p>}
    {rings.map((name,i)=>{
      const items=r.groups.filter(g=>g.ring===i)
      return items.length?<details key={name}><summary>{name} · {fmt(items.reduce((n,t)=>n+t.minutes,0))}</summary>
        {items.map(t=><div key={t.title+t.color}>{bar(t.title,t.minutes,colors[t.color],i===2?r.actual:r.planned)}</div>)}
        <p>Overlaps share minutes equally within each total.</p></details>:null
    })}
    <p>{r.count?Math.round(100*r.done/r.count)+'% completed · ':''}{r.entries}/{r.days} days journaled</p>
    {!!r.nights&&<p>{fmt(r.avg)} average sleep{r.variation!==null?' · '+fmt(r.variation)+' average wake-time change':''}</p>}
    {!!(r.paid.length+r.upcoming.length+r.late.length)&&<>{bills('Upcoming',r.upcoming)}{bills('Paid',r.paid)}{bills('Overdue',r.late)}</>}
  </Card>
}
