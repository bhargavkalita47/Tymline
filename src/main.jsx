import './compat.mjs'
import {GlassSlideToConfirm} from './components/liquid-glass/glass-slide-to-confirm'
import {Shortcuts} from './shortcuts'
import {useMotion} from './motion'
import {GlassSurfaceProvider} from './components/liquid-glass/glass-surface'
import {RingKey,ChoiceCard} from './pieces'
import {CircleDashed,Bell,CreditCard,ChevronRight} from 'lucide-react'
import {reminderData} from './reminders.mjs'
import {Finish,Button} from './components/liquid-glass/finish'
import {MarkForm} from './marks.jsx'
import {ActivityForm} from './recording.jsx'
import {schedule,plannerEncoder} from './projection.mjs'
import {begin,finish as stopActivity} from './life.mjs'
import {native,feedback,pulse,pageScroller} from './mobile.mjs'
import {dismissTop} from './controls.jsx'
import {useLayoutEffect,useEffect,useRef,useState,useMemo,useCallback} from 'react'
import {protect,reveal} from './private-entry.mjs'
import {useStartup,Slot} from './startup.jsx'
import {memo} from 'react'
import {createPortal,flushSync} from 'react-dom'
const vault=window.JournalLock
import {createRoot} from 'react-dom/client'
import {ChartNoAxesColumn,CalendarDays,ChevronDown,Flame,Plus,Clock4,BookOpen,Settings} from 'lucide-react'
import {GlassTabBar,GlassTabBarPanel} from './components/liquid-glass/glass-tab-bar'
import {Calendar,Dial,Timeline,Week,DateInput} from './planner.jsx'
import {Sheet,Form,Sleep,Insights,Settings as Preferences} from './sheets.jsx'
import {Editor,Journal} from './journal.jsx'
import {key,shift,pretty,start,record,journalStats,emptyNote,hasText} from './model.mjs'

const storageKey='tymline.v1'
const nav=[['day','Planner',Clock4],['calendar','Calendar',CalendarDays],['journal','Journal',BookOpen],['insights','Insights',ChartNoAxesColumn]]
const items=nav.map(([value,label,Icon])=>({value,label,icon:<Icon strokeWidth={1.9}/>}))
const titles={block:'New time block',mark:'Reminder',bill:'Payment',settings:'Settings',new:'New task',edit:'Edit task',event:'New event',sleep:'Sleep'}
function load(){
  try{
    const stored=native?.read?.()
    const json=stored??localStorage.getItem(storageKey)
    return {data:json?JSON.parse(json):start(),persisted:true,loaded:!!json&&(!native?.store||stored!=null)}
  }catch{return {data:start(),persisted:false}}
}
function App(){
  const source=useRef(null)
  const [state,save]=useState(()=>{
    const {data,...status}=load()
    source.current=status
    return data
  })
  const [canWrite,allowWrite]=useState(source.current.persisted)
  const [persisted,stored]=useState(source.current.persisted)
  const [now,tick]=useState(()=>new Date())
  const today=key(now)
  const [day,setDay]=useState(today)
  const [filter,setFilter]=useState('All')
  const [reset,recenter]=useState(0)
  function goToday(){
    setDay(today)
    setFilter('All')
    recenter(n=>n+1)

    goto('day')
  }
  const [tab,setTab]=useState('day')
  const [hosts]=useState(()=>Object.fromEntries(items.map(({value})=>[value,document.createElement('main')])))
  const [sheet,setSheet]=useState(null)
  const [editor,open]=useState(null)
  const warm=useStartup(tab,!!editor||!!sheet)
  const [generation,bump]=useState(0)
  const [message,say]=useState('')
  const toastMotion=useMotion(message,'settle')
  useEffect(()=>{document.documentElement.classList.toggle('quiet',!!state.prefs.quiet)},[state.prefs.quiet])
  const notice=useRef(),previous=useRef(today)
  const projection=useMemo(()=>schedule(state,day),[state.tasks,state.skip,state.activities,state.running,day,state.running?now:null])
  const tasks=useMemo(()=>projection.progress(state.log),[projection,state.log])
  const rewards=useMemo(()=>editor?null:journalStats(state.notes,today),[editor,state.notes,today])
  const row=sheet?.id?tasks.find(t=>t.id===sheet.id):null
  const task=row?.source?state.tasks.find(t=>t.id===row.source):row
  const count=rewards?.streak??0
  const toast=(text,after=null,before=null,action=null)=>{
    clearTimeout(notice.current)
    say({text,after,before,action})
    notice.current=setTimeout(()=>say(''),after||action?6000:2100)
  }
  const undoable=message&&message.after===state&&!sheet&&!editor
  function undo(){
    save(current=>current===message.after?message.before:current)
    say('')
  }
  const show=useCallback((type,id,any)=>setSheet({type,id,any}),[])
  const [,refreshPermission]=useState(0)
  const close=()=>setSheet(null)
  const currentTab=useRef(tab)
  useLayoutEffect(()=>{currentTab.current=tab},[tab])
  const goto=useCallback(value=>{
    if(currentTab.current!==value){pulse(2);setFilter('All')}
    setTab(value)
    setSheet(null)
    pageScroller().scrollTo(0,0)
  },[])
  const add=any=>show('new',null,any)
  const edit=useCallback(t=>t.live?toast('Finish recording to edit'):show(t.actual?'actual':'edit',t.id),[])
  const journalScroll=useRef(null)
  const privateNote=useMemo(()=>!!editor&&state.notes.some(n=>n.id===editor.id&&n.sealed),[editor,state.notes])
  const pendingAuth=useRef(null)
  function verify(run){
    if(pendingAuth.current)return
    pendingAuth.current=run
    vault.authenticate()
  }
  useLayoutEffect(()=>{
    window.journalResult=ok=>{
      const run=pendingAuth.current
      pendingAuth.current=null
      if(!ok||!run||document.hidden){vault.end();return}
      try{run()}catch{
        vault.end()
        const error='Could not access this entry. Check your screen lock and original installation.'
        if(editor)window.alert(error)
        else toast(error)
      }
    }
    window.hideJournal=()=>{if(privateNote)flushSync(()=>open(null))}
    return ()=>{delete window.hideJournal;delete window.journalResult}
  })
  useLayoutEffect(()=>{
    if(privateNote)return ()=>vault?.end()
  },[privateNote])
  useLayoutEffect(()=>{pendingAuth.current=null},[tab,editor])
  function lock(note){
    if(!hasText(note))return
    if(privateNote){write(note,true);finish();toast('Lock removed');return}
    verify(()=>{
      if(vault.begin(note.id,'')!=='')throw Error()
      const row=protect(vault,note)
      vault.end()
      bump(n=>n+1)
      save(s=>({...s,notes:s.notes.map(n=>n.id===note.id?row:n)}))
      finish()
      toast('Entry locked')
    })
  }
  const entry=(n,button)=>{
    journalScroll.current=button?{id:n.id,y:button.getBoundingClientRect().top,scroll:pageScroller().scrollTop??window.scrollY}:{scroll:0}
    if(n.sealed)verify(()=>open(reveal(vault,n)))
    else open(n)
  }
  useLayoutEffect(()=>{
    if(editor)pageScroller().scrollTo(0,0)
    else if(journalScroll.current!==null){
      if(tab==='journal'){
        const {id,y,scroll}=journalScroll.current
        const row=id&&Array.from(document.querySelectorAll('.note-card [data-entry]')).find(el=>el.dataset.entry===id)
        if(row)pageScroller().scrollBy(0,row.getBoundingClientRect().top-y)
        else pageScroller().scrollTo(0,scroll)
      }
      journalScroll.current=null
    }
  },[editor,tab])
  const mark=useCallback((t,done)=>{
    if(t.event||done===t.done)return
    save(current=>record(current,t.on??day,t.source??t.id,done?(t.goal??1):0))
    say('')
    pulse(done?1:0)
  },[day])
  const finish=()=>open(null)
  // Skip the redundant round trip of an unchanged saved planner at launch.
  const [encode]=useState(plannerEncoder)
  const lastStored=useRef(source.current.loaded?state:null)
  useEffect(()=>{
    feedback(state.prefs.haptics!==false)
    if(!canWrite||lastStored.current===state)return
    const json=encode(state)
    let ok=false
    try{if(native?.store){native.store(json);ok=true}}catch{}
    try{localStorage.setItem(storageKey,json);ok=true}catch{
      if(ok&&state.notes.some(n=>n.sealed)){
        try{localStorage.removeItem(storageKey)}catch{ok=false}
      }
    }
    lastStored.current=ok?state:null
    stored(ok)
  },[state,canWrite])
  useEffect(()=>{
    if(canWrite)native?.recording?.(state.running?.id||'',state.running?.start||0)
  },[state.running,canWrite])
  const alerts=useRef(null)
  const taskAlerts=useMemo(()=>state.tasks.some(t=>t.notify),[state.tasks])
  useEffect(()=>{
    if(!canWrite||!native?.reminders)return
    const json=JSON.stringify(reminderData(state))
    if(json===alerts.current)return
    native.reminders(json)
    alerts.current=json
  },[state.marks,state.tasks,taskAlerts?state.log:null,taskAlerts?state.skip:null,canWrite])
  useEffect(()=>{
    window.syncRecording=()=>{
      if(document.querySelector('.notify'))refreshPermission(x=>x+1)
      native?.refreshAlerts?.()
      const requested=native?.requestedDay?.()
      if(requested){
        close();open(null);setTab('calendar');setDay(requested);setFilter('All');pageScroller().scrollTo(0,0)
      }
      save(s=>{
        const end=s.running&&native?.finished?.(s.running.id)
        return end?stopActivity(s,end):s
      })
    }
    window.addEventListener('focus',window.syncRecording)
    return ()=>window.removeEventListener('focus',window.syncRecording)
  },[])
  useEffect(()=>{
    // The dial shows whole minutes. Sleep while the WebView is hidden.
    let id
    const refresh=()=>{
      clearTimeout(id)
      if(document.hidden)return
      window.syncRecording()
      const current=new Date()
      tick(last=>Math.floor(+last/60000)===Math.floor(+current/60000)?last:current)
      id=setTimeout(refresh,60000-(+current%60000))
    }
    refresh()
    document.addEventListener('visibilitychange',refresh)
    return ()=>{clearTimeout(id);document.removeEventListener('visibilitychange',refresh)}
  },[])
  useEffect(()=>{
    if(previous.current!==today&&!sheet&&!editor){
      if(day===previous.current)setDay(today)
      previous.current=today
    }
  },[now,sheet,editor])
  useEffect(()=>{
    window.goBack=()=>{
      if(dismissTop())return true
      if(sheet)close()
      else if(editor)finish()
      else if(tab!=='day')goto('day')
      else if(day!==today)setDay(today)
      else return false
      return true
    }
    const escape=e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!sheet&&!document.querySelector('[role=dialog]'))window.goBack()}
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[sheet,tab,editor,day,today])
  const context={goto,open:show,state,save,now,day,setDay,today,toast,close,mark,edit,task,add,filter,setFilter}
  const shown=useMemo(()=>filter==='All'?tasks:tasks.filter(t=>!t.event&&(filter==='Completed'?t.done:!t.done)),[tasks,filter])
  function write(note,unprotect=false){
    // Clearing the last character in a saved entry is not a delete gesture.
    if(!hasText(note)&&hasText(editor))note=editor
    if(hasText(note)&&note.day!==day)setDay(note.day)
    const keep=hasText(note)
    if(privateNote&&!unprotect){
      try{note=protect(vault,note)}catch{stored(false);return}
    }
    save(s=>({...s,notes:[...(keep?[note]:[]),...s.notes.filter(n=>n.id!==note.id)]}))
  }
  const addHold=useRef(null)
  function primary(){
    if(tab==='journal')entry(emptyNote(day))
    else if(tab==='insights')show('sleep')
    else show('choose')
  }
  function quickTask(){
    if(state.running)return
    const running={...begin(),title:'Quick task'}
    pulse(1)
    native?.permission?.()
    save(s=>s.running?s:{...s,running,prefs:{...s.prefs,hidden:(s.prefs.hidden||[]).filter(i=>i!==2)}})
    goToday()
  }
  const addName=tab==='calendar'?'Add to calendar':tab==='journal'?'New entry':tab==='insights'?'Sleep log':'Add to plan'
  const navigation=useMemo(()=>(
      <GlassTabBar aria-label="Main navigation" value={tab} onValueChange={goto} items={items}
        className="dock" surface="hybrid" style={{'--tab-bar-accent':'#488aff'}}>
        {items.map(item=><GlassTabBarPanel key={item.value} value={item.value} keepMounted={false}>
          {tab===item.value&&<Slot host={hosts[item.value]}/>}
        </GlassTabBarPanel>)}
      </GlassTabBar>
  ),[tab,goto,hosts])
  const tools=useMemo(()=><div className="tools row"><button className="streak" aria-label={count+' day journal streak. See insights'} onClick={()=>goto('insights')} data-glass-host=""><Finish/><Flame size={19}/>{count}</button>
    <button aria-label="Settings" className="round" onClick={()=>show('settings')} data-glass-host=""><Finish/><Settings size={21}/></button></div>,[count,goto,show])
  return <>
    {!persisted&&<p role="alert" className="storage-error">Storage unavailable. Changes may be lost when you close Tymline.</p>}
    {editor?<Editor privateNote={privateNote} lock={lock} full={state.prefs.full} base={editor} close={finish} persisted={persisted} update={write} remove={n=>{const next={...state,notes:state.notes.filter(b=>b.id!==n.id)};save(next);finish();toast('Entry deleted',next,state)}}/>:null}
    <div hidden={!!editor} className="app" data-glass-skip={sheet?"":undefined}>
      <header className="desktop-bar">
        <button className="brand" onClick={goToday}>
          <svg viewBox="0 0 40 40" width="35" height="35" fill="none" strokeWidth="7.5" strokeLinecap="round">
            <circle cx="20" cy="20" r="15" stroke="#488aff" strokeDasharray="48 100" transform="rotate(-87 20 20)"/>
            <circle cx="20" cy="20" r="15" stroke="#ad9aff" strokeDasharray="25 100" transform="rotate(139 20 20)"/>
          </svg>Tymline
        </button>
        <div className="row">{tools}<button className="primary" onClick={primary} data-glass-host=""><Finish tinted/><Plus size={19}/>{addName}</button></div>
      </header>
      {navigation}
      {items.map(({value,label})=>(tab===value||warm.has(value))&&!(editor&&value==='journal')&&createPortal(
        <Screen tab={value} title={label} active={tab===value&&!editor} context={context}
          covered={!!sheet} tasks={tasks} shown={value==='day'?shown:tasks}
          geometry={filter==='All'?projection.rows:shown} reset={reset} tools={tools} rewards={rewards} entry={entry} goToday={goToday}/>,
        hosts[value],generation+'-'+value))}
      <button className="fab" data-glass-skip="" aria-label={addName} onContextMenu={e=>e.preventDefault()}
        onPointerDown={e=>{addHold.current=e.timeStamp}}
        onPointerCancel={()=>{addHold.current=null}}
        onClick={e=>{
          const held=addHold.current!==null&&e.detail>0&&e.timeStamp-addHold.current>=400
          addHold.current=null
          if(held&&(tab==='day'||tab==='calendar')){pulse(2);add(true)}
          else primary()
        }} data-glass-host=""><Finish tinted/><Plus size={28}/></button>
      {sheet&&<Sheet key={sheet.type} title={sheet.title??(sheet.type==='quick'?task?.title:sheet.type==='choose'?'Add to '+pretty(day,{month:'short',day:'numeric'}):task?.actual?'Edit activity':task?.major?'Edit time block':task?.event?'Edit event':titles[sheet.type])} close={close}>
        {sheet.type==='quick'&&task&&<Shortcuts {...context} day={row?.on??day}/>}
        {sheet.type==='choose'&&<div className="add-choices">
          {[
            ['block','Time block','Outer ring · Work, school, gym',<RingKey index={0}/>],
            ['new','Task','Middle ring · Walk, call',<RingKey index={1}/>],
            ['any','Anytime task',null,<CircleDashed size={23}/>],
            ['event','Event','Middle ring · Meeting',<CalendarDays size={23}/>],
            ['mark','Reminder',null,<Bell size={22}/>],
            ['bill','Payment',null,<CreditCard size={23}/>]
          ].map(([type,label,detail,icon])=><ChoiceCard key={type}><button onClick={()=>type==='any'?add(true):show(type)}>
             <span className="kind-icon">{icon}</span><span><strong>{label}</strong>{detail&&<small>{detail}</small>}</span><ChevronRight size={16}/></button></ChoiceCard>)}
          {day===today&&!state.running&&<div className="confirm-track quick-slide">
            <GlassSlideToConfirm size="md" hint={false} shimmer={false} onConfirm={quickTask} pendingLabel="Starting" successLabel="Started">Slide to start quick task</GlassSlideToConfirm>
          </div>}
        </div>}
        {['edit','new','block','event'].includes(sheet.type)&&<Form rename={title=>setSheet(current=>current&&current.type===sheet.type?{...current,title}:current)} block={sheet.type==='block'} event={sheet.type==='event'||!!task?.event&&!task?.major} {...context} day={row?.on??day} any={sheet.any}/>}
        {['bill','mark'].includes(sheet.type)&&<MarkForm payment={sheet.type==='bill'} {...context} markId={sheet.id}/>}
        {sheet.type==='actual'&&task&&<ActivityForm {...context}/>}
        {sheet.type==='settings'&&<Preferences {...context} restore={data=>{allowWrite(true);bump(n=>n+1);save(data)}}/>}
        {sheet.type==='sleep'&&<Sleep {...context}/>}
      </Sheet>}
    </div>
    {message&&!sheet&&!editor&&<div role="status" ref={toastMotion} className="toast" data-glass-skip="" data-glass-host=""><Finish floating/>{message.text}{message.action&&!sheet&&!editor&&<button onClick={()=>{message.action.run();say('')}}>{message.action.label}</button>}{undoable&&<button type="button" onClick={undo}>Undo</button>}</div>}
  </>
}

// A covered sheet can change frequently while typing. Only a change to the
// underlying screen's inputs should reconcile its contents. Inactive screens
// consume the latest snapshot on activation, never one update per keystroke.
const Screen=memo(function Screen({tab,title,context,covered,tasks,shown,geometry,reset,tools,rewards,entry,goToday}){
  const {state,day,today,setDay,goto,open:show}=context
  const timeline=<Timeline {...context} tasks={shown} calendar={tab==='calendar'} full={state.prefs.full}/>
  return <>
            <div data-glass-skip={covered?'':undefined} className={'heading '+(tab==='day'?'with-week':'')}>
              <div className="section-title">
                <div>
                  <div className="row"><h1>{tab==='day'?<button className="today-link" onClick={goToday}>{day===today?'Today':day===shift(today,1)?'Tomorrow':day===shift(today,-1)?'Yesterday':'Planner'}</button>:title}</h1>
                  {tab!=='day'&&day!==today&&<Button size="sm" className="back-today" onClick={()=>setDay(today)}>Today</Button>}</div>
                  {tab!=='calendar'&&<DateInput day={day} setDay={setDay}>{pretty(day,{weekday:'long',month:'short',day:'numeric',...(day.slice(0,4)!==today.slice(0,4)?{year:'numeric'}:{})})}<ChevronDown size={14}/></DateInput>}
                </div>{tools}
              </div>
              {tab==='day'&&day!==today&&<Button size="sm" className="jump-back" onClick={goToday}>Today</Button>}
              {tab==='day'&&<Week reset={reset} day={day} today={today} setDay={setDay}/>}
            </div>
            {tab==='day'&&<div className="columns"><Dial {...context} tasks={geometry} progress={shown} covered={covered}/>{timeline}</div>}
            {tab==='calendar'&&<Calendar {...context} rows={tasks} note={()=>{goto('journal');if(!state.notes.some(n=>n.day===day))entry(emptyNote(day))}}>{timeline}</Calendar>}
            {tab==='journal'&&<Journal full={state.prefs.full} rewards={rewards} notes={state.notes} day={day} open={entry} setDay={setDay}/>}
            {tab==='insights'&&<Insights {...context} open={show}/>}
  </>
},(old,next)=>{
  if(!next.active)return true
  const a=old.context,b=next.context
  return a.state===b.state&&a.day===b.day&&a.today===b.today&&a.filter===b.filter&&
    (next.tab==='journal'||a.now===b.now)&&old.shown===next.shown&&
    old.reset===next.reset&&old.covered===next.covered
})
if(native)document.documentElement.classList.add('mobile-page')
createRoot(document.getElementById('root')).render(<GlassSurfaceProvider surface="hybrid"><App/></GlassSurfaceProvider>)
