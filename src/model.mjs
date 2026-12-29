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
export const pretty = (day, options={month:'long',day:'numeric',year:'numeric'})=>date(day).toLocaleDateString('en-US',options)
export const minutes = s=>Number(s.split(':')[0])*60+Number(s.split(':')[1])
export const hhmm = m=>pad(Math.floor(m/60)%24)+':'+pad(m%60)
export const clock = (m,full=false)=> full?hhmm(m):(Math.floor(m/60)%12||12)+':'+pad(m%60)+(m%1440<720?' AM':' PM')
export const duration = m=>[m>=60?Math.floor(m/60)+'h':'',m%60?m%60+'m':''].filter(Boolean).join(' ')||'0m'
export const uid = ()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
export const colors=['#C2F96B','#AD9AFF','#FFAC73','#6CDBF9','#FF84B1','#61E2C4','#FFD769']
export const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
export const repeatDays=[1,2,3,4,5,6,0]
export function start(day) {
  const templates = [
    ['Morning walk',420,60,0,'walk'],
    ['Deep work',540,150,1,'focus','minutes',90],
    ['Lunch break',750,60,2,'eat'],
    ['Design session',870,120,3,'pen','minutes',60],
    ['Workout',1080,75,4,'gym'],
    ['Wind down',1275,90,1,'moon'],
    ['Read a book',null,30,6,'book','minutes',20],
    ['Drink water',null,30,5,'water','count',8]
  ]
  return {version:1, tasks:templates.map(([title,time,len,color,icon,unit='check',goal=1],i)=>({
    id:'starter'+i,title,time,len,color,icon,unit,goal,from:day,days:repeatDays,starter:true,notes:''
  })), log:{}, skip:{}, sleep:{}, notes:[], timer:null, prefs:{full:false,plus:false}}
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
      return {...t,value,done:value>=t.goal}
    })
}
export function total(tasks) {
  const done=tasks.filter(t=>t.done).length
  return {done, count:tasks.length, pct:tasks.length?Math.round(done/tasks.length*100):0,
    duration:tasks.reduce((n,t)=>n+(t.time!==null?t.len:0),0)}
}
export function record(state,day,id,value) {
  const log={...state.log,[day]:{...state.log[day],[id]:value}}
  const timer=state.timer?.id===id && state.timer.day===day ? null:state.timer
  return {...state,log,timer}
}
// An edit from this date splits the routine. Prior occurrences retain their old labels and targets.
export function change(state,day,original,next,scope='one') {
  let {tasks,skip,log,timer}=state
  if (original) {
    const id=original.id
    const single=original.days.length && scope==='one'
    if (single) skip={...skip,[day]:[...(skip[day]||[]),id]}
    else if(original.days.length && day>original.from)
      tasks=tasks.map(t=>t.id===id?{...t,until:day}:t)
    else tasks=tasks.filter(t=>t.id!==id)
    if(timer?.id===id && (timer.day===day||(!single&&timer.day>day))) timer=null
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
          old>=original.goal?task.goal:original.unit===task.unit?Math.min(old,task.goal):0}
      }
    }
  }
  return {...state,tasks,log,skip,timer}
}
export const remaining = (timer,now)=>timer.end?Math.max(0,Math.ceil((timer.end-now)/1000)):timer.seconds
export function settle(state,now) {
  const t=state.timer
  if(!t||remaining(t,now)>0)return state
  return record(state,t.day,t.id,t.goal)
}
export const streak = (state,day)=>{
  let n=0
  for(let i=0;i<=3660;i++){
    const list=plan(state,shift(day,-i))
    if(list.some(t=>t.done)) n++
    else if(i)break
  }
  return n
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

export function archive(state,t,today){
  const last=state.log[today]?.[t.id]?shift(today,1):today
  const restoring=!!t.archived
  const since=restoring?null:last
  const breaks=restoring&&today>t.archived?[...(t.breaks||[]),[t.archived,today]]:t.breaks
  const tasks=state.tasks.map(task=>task.id===t.id?{...task,archived:since,breaks}:task)
  return {...state,tasks,timer:state.timer?.id===t.id?null:state.timer}
}

export function markDate(state,day){
  const marked={...state.marked}
  if(marked[day])delete marked[day]
  else marked[day]=true
  return {...state,marked}
}

// Half-open intervals keep adjacent tasks from appearing as overlaps.
export function sharedTime(tasks){
  const events=new Map()
  for(const {time,len} of tasks){
    if(time==null)continue
    events.set(time,(events.get(time)||0)+1)
    events.set(time+len,(events.get(time+len)||0)-1)
  }
  let active=0,start
  const parts=[]
  for(const [at,delta] of [...events].sort(([a],[b])=>a-b)){
    const next=active+delta
    if(active<2&&next>=2)start=at
    if(active>=2&&next<2)parts.push([start,at])
    active=next
  }
  return parts
}
