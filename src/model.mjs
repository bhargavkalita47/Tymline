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
export const colors=['#C2F96B','#AD9AFF','#FFAC73','#6CDBF9','#FF84B1','#61E2C4','#FFD769']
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
  return state.tasks.filter(t=>occurs(state,t,day))
    .sort((a,b)=>(a.time??Infinity)-(b.time??Infinity))
    .map(t=>{
      const value=state.log[day]?.[t.id]||0
      return {...t,value,done:value>=(t.goal??1)}
    })
}
export function total(tasks) {
  const scheduled=tasks
  tasks=tasks.filter(t=>!t.event)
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
export const hasText = n=>!!(n.title.trim()||n.blocks.some(b=>b.text.trim()))
export const emptyNote = day=>({id:uid(),day,title:'',blocks:[blank()],updated:Date.now()})

// Choose a free interval near the start of the workday for the initial form value.
export function openSlot(tasks,len=30){
  const ordered=tasks.filter(t=>t.time!=null).sort((a,b)=>a.time-b.time)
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
export const randomColor=()=>Math.floor(Math.random()*colors.length)
