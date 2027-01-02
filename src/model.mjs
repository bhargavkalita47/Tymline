export const pad = n => String(n).padStart(2,'0')
export const key = d => [String(d.getFullYear()).padStart(4,'0'),pad(d.getMonth()+1),pad(d.getDate())].join('-')
// Use local noon. UTC conversions shift the selected date in many time zones.
export const date = day => new Date(day+'T12:00:00')
export function shift(day,n) {
  const d=date(day)
  d.setDate(d.getDate()+n)
  return key(d)
}
export function month(day,n) {
  const d=date(day), number=d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth()+n)
  const end=new Date(d)
  end.setMonth(end.getMonth()+1,0)
  d.setDate(Math.min(number,end.getDate()))
  return key(d)
}
export const range = n => Array.from({length:n},(_,i)=>i)
export const monday = day => shift(day,-((date(day).getDay()+6)%7))
const formats=new Map()
export const pretty = (day, options={month:'long',day:'numeric',year:'numeric'})=>{
  const id=JSON.stringify(options)
  if(!formats.has(id))formats.set(id,new Intl.DateTimeFormat('en-US',options))
  return formats.get(id).format(date(day))
}
export const minutes = s=>Number(s.split(':')[0])*60+Number(s.split(':')[1])
export const hhmm = m=>pad(Math.floor(m/60)%24)+':'+pad(m%60)
export const clock = (m,full=false)=> full?hhmm(m):(Math.floor(m/60)%12||12)+':'+pad(m%60)+(m%1440<720?' AM':' PM')
export const duration = m=>[m>=60?Math.floor(m/60)+'h':'',m%60?m%60+'m':''].filter(Boolean).join(' ')||'0m'
export const uid = ()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
export const colors=['#C2F96B','#AD9AFF','#FFAC73','#6CDBF9','#FF84B1','#61E2C4','#FFD769',
  '#E50914','#FF725C','#E59BFF','#5F91FF','#41CD79','#DAA477','#BBC6D8','#FF861B','#FFD60A','#1677FF','#983FFF']
export const colorNames=['Lime','Violet','Peach','Sky blue','Pink','Mint','Butter',
  'Red','Coral','Lilac','Royal blue','Green','Caramel','Silver','Orange','Yellow','Blue','Purple']
// Existing colour IDs stay stable in saved plans and backups.
export const paletteIds=[7,14,15,11,16,17,4,2,6,0,5,3,1,9]
export const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
export const repeatDays=[1,2,3,4,5,6,0]
export function start(){
  return {version:2,tasks:[],log:{},skip:{},sleep:{},notes:[],prefs:{full:false,plus:false}}
}
export function occurs(state,t,day) {
  if ((t.archived && t.archived<=day) || t.breaks?.some(([a,b])=>day>=a&&day<b))return false
  if (t.from>day || (t.until && day>=t.until) || state.skip[day]?.includes(t.id)) return false
  return t.days.length ? t.days.includes(date(day).getDay()) : t.from===day
}
export function plan(state,day) {
  const rows=[],yesterday=shift(day,-1)
  for(const t of state.tasks){
    const end=t.time==null?0:t.time+t.len
    function add(on,part){
      const value=state.log[on]?.[t.id]||0
      rows.push({...t,value,done:value>=(t.goal??1),...part})
    }
    // Only the view is split. Editing, completion and alarms belong to the start date.
    if(end>1440&&occurs(state,t,yesterday))
      add(yesterday,{id:t.id+':carry',source:t.id,on:yesterday,carry:true,time:0,len:end-1440})
    if(occurs(state,t,day))
      add(day,end>1440?{source:t.id,on:day,len:1440-t.time}:null)
  }
  return rows.sort((a,b)=>(a.time??Infinity)-(b.time??Infinity))
}
export const spanMinutes=(start,end)=>(end-start+1440)%1440
const family=t=>t.seriesId||t.id
const sameName=(a,b)=>a.title.trim().toLowerCase()===b.title.trim().toLowerCase()
  &&!!a.major===!!b.major&&!!a.event===!!b.event

// Resolve a skipped date before creating another overlapping weekly rule.
export function repeatConflict(state,next){
  if(!next.days.length)return null
  const day=next.from,weekday=date(day).getDay()
  const candidates=state.tasks.filter(t=>sameName(t,next)&&t.days.some(d=>next.days.includes(d))
    &&(!t.until||day<t.until)&&(!t.archived||day<t.archived))
  for(const t of candidates){
    if(!next.days.includes(weekday)||!state.skip[day]?.includes(t.id)||
      !occurs({...state,skip:{}},t,day))continue
    if(state.tasks.some(v=>family(v)===family(t)&&occurs(state,v,day)))continue
    if(next.days.length===t.days.length&&next.days.every(d=>t.days.includes(d)))
      return {restore:t}
  }
  return candidates.some(t=>t.time===next.time)?{duplicate:true}:null
}
export function restoreDate(state,day,t){
  const skip={...state.skip,[day]:state.skip[day].filter(id=>id!==t.id)}
  if(!skip[day].length)delete skip[day]
  return {...state,skip}
}
export function stopSeries(state,day,original){
  const tasks=state.tasks.flatMap(t=>{
    if(family(t)!==family(original)||t.until&&t.until<=day)return [t]
    if(t.from>=day)return []
    return t.days.length?[{...t,until:day}]:[t]
  })
  return {...state,tasks}
}
export function total(tasks) {
  const scheduled=tasks
  tasks=tasks.filter(t=>!t.event&&!t.carry)
  const done=tasks.filter(t=>t.done).length
  return {done, count:tasks.length, pct:tasks.length?Math.round(done/tasks.length*100):0,
    duration:scheduled.reduce((n,t)=>n+(t.time!==null?t.len:0),0)}
}
export function record(state,day,id,value) {
  const log={...state.log,[day]:{...state.log[day],[id]:value}}
  return {...state,log}
}
// An edit from this date splits the routine. Prior occurrences retain their old labels and targets.
export function change(state,day,original,next,scope='one') {
  if(original&&!next&&scope==='series')return stopSeries(state,day,original)
  let {tasks,skip,log}=state
  if (original) {
    const id=original.id
    const single=original.days.length && scope==='one'
    if (single) skip={...skip,[day]:[...(skip[day]||[]),id]}
    else if(original.days.length && day>original.from)
      tasks=tasks.map(t=>t.id===id?{...t,until:day}:t)
    else tasks=tasks.filter(t=>t.id!==id)
  }
  if (next) {
    const id=uid()
    const {done,value,until,starter,archived,breaks,...data}=next
    const task={...data,id}
    if(original&&(original.days.length||original.seriesId))task.seriesId=family(original)
    if (scope==='series'&&original){
      if (original.until) task.until=original.until
      if (original.archived) task.archived=original.archived
      if (original.breaks) task.breaks=original.breaks
      // Keep individual overrides when an earlier date splits a recurring series.
      skip={...skip}
      for(const [d,ids] of Object.entries(skip)){
        if(d>=day && ids.includes(original.id))skip[d]=[...ids,id]
      }
    }
    tasks=[...tasks,task]
    if (original) {
      log={...log}
      const days=scope==='series'?Object.keys(state.log).filter(k=>k>=day):[day]
      for (const k of days) {
        const old=state.log[k]?.[original.id]
        if(old==null)continue
        const dest=k===day?task.from:k
        if(occurs({...state,skip},task,dest))log[dest]={...log[dest],[id]:
          old>=(original.goal??1)?(task.goal??1):0}
      }
    }
  }
  // Editing a one-off plan replaces its ID. Keep the measured session linked.
  if(next&&original&&!original.days.length&&state.activities?.some(a=>a.planId===original.id)){
    const planId=tasks.at(-1).id
    return {...state,tasks,log,skip,activities:state.activities.map(a=>a.planId===original.id?{...a,planId}:a)}
  }
  return {...state,tasks,log,skip}
}
export function journalStats(notes,today){
  const days=new Set(notes.filter(n=>n.day<=today&&hasText(n)).map(n=>n.day))
  let streak=0
  let cursor=days.has(today)?today:shift(today,-1)
  while(days.has(cursor)){
    streak++
    cursor=shift(cursor,-1)
  }
  return {points:days.size*10,streak}
}
export const blank = (kind='text',text='')=>({id:uid(),kind,text,checked:false})
export const hasText = n=>!!(n.sealed||n.title.trim()||n.blocks.some(b=>b.text.trim()))
export function emptyNote(day){
  const created=Date.now()
  return {id:uid(),day,title:'',blocks:[blank()],created,updated:created}
}

// Choose a free interval near the start of the workday for the initial form value.
export function openSlot(tasks,len=30){
  const ordered=tasks.filter(t=>t.time!=null&&!t.openEnd).sort((a,b)=>a.time-b.time)
  for(const anchor of [540,360,0]){
    let start=anchor
    for(const t of ordered){
      if(start+len<=t.time)break
      start=Math.max(start,t.time+t.len)
    }
    if(start+len<=1440)return start
  }
  return null
}

export function markDate(state,day){
  const marked={...state.marked}
  if(marked[day])delete marked[day]
  else marked[day]=true
  return {...state,marked}
}

// Split at every boundary so the tint follows the active combination.
export function overlaps(tasks){
  const changes=new Map()
  function add(at,i,enter){
    if(!changes.has(at))changes.set(at,[])
    changes.get(at).push([i,enter])
  }
  tasks.forEach(({time,len},i)=>{
    if(time==null||len<=0)return
    add(time,i,true)
    add(time+len,i,false)
  })
  const active=new Set(),parts=[]
  let start
  for(const [end,events] of [...changes].sort(([a],[b])=>a-b)){
    if(active.size>1){
      const swatches=[...active].map(i=>colors[tasks[i].color])
      // Multiply the channels, with a slight shade for identical colours.
      const channels=[1,3,5].map(k=>Math.round(235*swatches.reduce(
        (v,c)=>v*parseInt(c.slice(k,k+2),16)/255,1)))
      parts.push({start,end,color:'rgb('+channels.join(',')+')'})
    }
    for(const [i,enter] of events)enter?active.add(i):active.delete(i)
    start=end
  }
  return parts
}
export const randomColor=()=>paletteIds[Math.floor(Math.random()*paletteIds.length)]

// Open plans occupy a point on the local clock until explicitly finished.
export function elapsedPlan(day,t,now=new Date()){
  if(!t.openEnd||t.time==null||t.done)return null
  if(t.startedAt&&(+now<t.startedAt||+now-t.startedAt>86400000))return null
  const today=key(now)
  const delta=today===day?0:today===shift(day,1)?1440:NaN
  const len=delta+now.getHours()*60+now.getMinutes()-t.time
  return len===0&&t.startedAt?1:len>=1&&len<=1440?len:null
}
export function finishPlan(state,day,row,now=new Date()){
  const original=state.tasks.find(t=>t.id===row.id)
  const len=elapsedPlan(day,row,now)
  if(!len||!original?.openEnd||!occurs(state,original,day))return state
  const {startedAt,...planData}=original
  const next=change(state,day,original,{...planData,from:day,days:[],openEnd:false,len},'one')
  const saved=next.tasks.at(-1)
  // Only an intentional Start now has an observed start. Never infer attendance from a calendar time.
  if(startedAt){
    const actual={id:uid(),planId:saved.id,title:saved.title,color:saved.color,start:startedAt,end:Math.max(startedAt+1,+now)}
    next.activities=[...(state.activities||[]),actual]
  }
  return saved.event?next:record(next,day,saved.id,saved.goal??1)
}
