import {minutes,plan,shift,key,month,uid,randomColor} from './model.mjs'
export const rings=['Time blocks · Outer','Tasks & events · Middle','Recorded · Inner']
export const ring=t=>t.actual?2:t.major?0:1
export const midnight=d=>+new Date(d+'T00:00:00')
export const begin=()=>({id:uid(),title:'Activity',color:randomColor(),start:Date.now()})
export function finish(s,end=Date.now()){
  if(!s.running)return s
  return {...s,running:null,activities:[...(s.activities||[]),{...s.running,end:Math.max(end,s.running.start+1)}]}
}
export function dayRows(s,d,now=Date.now()){
  const rows=plan(s,d)
  const a=midnight(d),b=midnight(shift(d,1))
  function add(t,live=false){
    if(t.start>=b||t.end<=a)return
    const start=Math.max(a,t.start),end=Math.min(b,t.end)
    const date=new Date(start)
    const time=date.getHours()*60+date.getMinutes()+date.getSeconds()/60+date.getMilliseconds()/60000
    rows.push({...t,actual:true,live,event:true,time,len:(end-start)/60000,days:[],from:d})
  }
  for(const t of s.activities||[])add(t)
  if(s.running)add({...s.running,end:Math.max(now,s.running.start+1)},true)
  return rows.sort((x,y)=>(x.time??Infinity)-(y.time??Infinity))
}
// Split shared minutes evenly between labels. Planned and recorded are separate measures.
export function allocation(rows){
  const edges=[],active=new Set(),byName=new Map()
  for(const t of rows)if(t.time!=null&&!t.openEnd)edges.push([t.time,t,true],[t.time+t.len,t,false])
  let last=0,total=0
  for(const [at,t,on] of edges.sort((a,b)=>a[0]-b[0])){
    if(active.size&&at>last){
      total+=at-last
      for(const row of active){
        const k=ring(row)+"/"+row.title+"/"+row.color
        const item=byName.get(k)||{title:row.title,color:row.color,ring:ring(row),minutes:0}
        item.minutes+=(at-last)/active.size
        byName.set(k,item)
      }
    }
    on?active.add(t):active.delete(t)
    last=at
  }
  return {total,items:[...byName.values()]}
}
export function due(e,d){
  if(d<e.from||(e.until&&d>=e.until))return false
  if(e.unit==='once')return e.from===d
  if(e.unit==='week'||e.unit==='day')
    return ((Date.parse(d)-Date.parse(e.from))/86400000)%(e.step*(e.unit==='week'?7:1))===0
  const n=(+d.slice(0,4)-Number(e.from.slice(0,4)))*12+Number(d.slice(5,7))-Number(e.from.slice(5,7))
  return n%(e.step*(e.unit==='year'?12:1))===0&&month(e.from,n)===d
}
export const marksOn=(s,d)=>(s.marks||[]).filter(e=>due(e,d))
export function payments(s,first,last,today){
  const rows=[]
  for(let d=first;d<=last&&d.length===10;d=shift(d,1))for(const e of marksOn(s,d)){
    if(e.payment)rows.push({d,e,paid:e.paid?.[d],upcoming:d>=today&&!e.paid?.[d]})
  }
  return rows
}
export const amount=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
// Sleep belongs to its wake date. Clip both this morning and the next night's
// pre-midnight part to the day, then union with plans before counting free time.
export function sleeping(s,d){
  const parts=[]
  for(const [stamp,offset] of [[d,0],[shift(d,1),1440]]){
    const night=s.sleep[stamp]
    if(!night)continue
    const end=offset+minutes(night.wake)
    const time=Math.max(0,end-night.diff),len=Math.min(1440,end)-time
    if(len>0)parts.push({time,len,title:'Sleep'})
  }
  return parts
}
export function report(s,day,today,period,now=Date.now()){
  const first=period==='Year'?day.slice(0,4)+'-01-01':period==='Month'?day.slice(0,8)+'01':period==='Week'?shift(day,-6):day
  const last=period==='Year'?day.slice(0,4)+'-12-31':period==='Month'?shift(month(first,1),-1):day
  // Index one-off plans once per report instead of scanning the entire history for each day.
  const tasksFor=indexPlans(s.tasks)
  const from=midnight(first),until=midnight(shift(last,1))
  const activities=(s.activities||[]).filter(a=>a.start<until&&a.end>from)
  const groups=new Map(),journal=new Set(s.notes.filter(t=>t.sealed||t.blocks.some(b=>b.text.trim())||t.title.trim()).map(t=>t.day))
  let upcomingCount=0,planned=0,actual=0,available=0,elapsed=0,done=0,count=0,entries=0,nights=0,sleep=0,matched=0,error=0,days=0
  const wakes=[]
  for(let d=first;d<=last&&d.length===10;d=shift(d,1)){
    const relevant=tasksFor(d)
    const rows=dayRows({...s,tasks:relevant,activities},d,now),p=allocation(rows.filter(t=>!t.actual)),a=allocation(rows.filter(t=>t.actual))
    const span=midnight(shift(d,1))-midnight(d)
    const asleep=sleeping(s,d)
    const occupied=asleep.length?allocation([...rows.filter(t=>!t.actual),...asleep]).total:p.total
    available+=Math.max(0,span/60000-occupied)
    elapsed+=Math.min(span,Math.max(0,now-midnight(d)))/60000
    planned+=p.total
    actual+=a.total
    if(d<=today){days++;if(journal.has(d))entries++}
    for(const t of rows)if(!t.event&&!t.carry){if(d>today){upcomingCount++;continue}count++;if(t.done)done++}
    if(s.sleep[d]){
      nights++;sleep+=s.sleep[d].diff
      const [h,m]=s.sleep[d].wake.split(':').map(Number)
      wakes.push(h*60+m)
    }
    for(const item of [...p.items,...a.items]){
      const id=item.ring+'/'+item.title+'/'+item.color
      const group=groups.get(id)||{...item,minutes:0}
      group.minutes+=item.minutes
      groups.set(id,group)
    }
    // Compare only matching labels on the same date. Anonymous recordings have no inferred link.
    const estimates=new Map()
    for(const t of p.items){
      const name=t.title.trim().toLowerCase()
      estimates.set(name,(estimates.get(name)||0)+t.minutes)
    }
    const recordings=new Map()
    for(const t of a.items){
      const name=t.title.trim().toLowerCase()
      recordings.set(name,(recordings.get(name)||0)+t.minutes)
    }
    for(const [name,minutes] of recordings){
      const estimate=estimates.get(name)
      if(estimate&&name!=='activity'){
        matched+=Math.max(estimate,minutes)
        error+=Math.abs(estimate-minutes)
      }
    }
  }
  const differences=wakes.slice(1).map((v,i)=>Math.abs(v-wakes[i])).map(n=>Math.min(n,1440-n))
  const bills=payments(s,first,last,today)
  return {first,last,planned,actual,upcomingCount,free:available,missing:Math.max(0,elapsed-actual),
    groups:[...groups.values()].sort((a,b)=>b.minutes-a.minutes),done,count,entries,days,nights,
    avg:nights?Math.round(sleep/nights):null,variation:differences.length?Math.round(differences.reduce((a,b)=>a+b,0)/differences.length):null,
    accuracy:matched?Math.round(100*(1-error/matched)):null,
    upcoming:bills.filter(r=>r.upcoming),paid:bills.filter(r=>r.paid),late:bills.filter(r=>!r.upcoming&&!r.paid)}
}

// Resolve the originating plan before visibility filters, so hiding its ring
// cannot make a linked measurement reappear as an independent quick task.
// Insights still uses dayRows directly to measure the precise elapsed time.
export function plannerRows(state,day,now){
  return timelineRows(dayRows(state,day,now))
}

export function timelineRows(rows){
  const plans=new Set(rows.filter(t=>!t.actual).map(t=>t.source??t.id))
  return rows.filter(t=>!t.actual||!t.planId||!plans.has(t.planId))
}

function indexPlans(tasks){
  const singles=new Map(),series=[]
  for(const t of tasks){
    if(t.days.length){series.push(t);continue}
    const list=singles.get(t.from)||[]
    list.push(t)
    singles.set(t.from,list)
  }
  return d=>[...series,...(singles.get(d)||[]),...(singles.get(shift(d,-1))||[])]
}

// Only counts are needed for month dots. The selected day's rows come from App.
export function calendarCounts(s,start,count,now=Date.now()){
  const tasksFor=indexPlans(s.tasks)
  const notes=new Map()
  for(const n of s.notes)notes.set(n.day,(notes.get(n.day)||0)+1)
  const from=midnight(start),until=midnight(shift(start,count))
  const activities=(s.activities||[]).filter(a=>a.start<until&&a.end>from)
  const days=new Map()
  for(let i=0;i<count;i++){
    const d=shift(start,i)
    const rows=plannerRows({...s,tasks:tasksFor(d),activities},d,now)
    const marks=marksOn(s,d)
    let bills=0
    for(const m of marks)if(m.payment)bills++
    days.set(d,[rows.length,bills,marks.length-bills+(s.marked?.[d]?1:0),notes.get(d)||0])
  }
  return days
}
