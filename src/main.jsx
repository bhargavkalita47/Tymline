import {GlassSurfaceProvider} from './components/liquid-glass/glass-surface'
import {RingKey} from './pieces'
import {Bell,CreditCard,ChevronRight} from 'lucide-react'
import {reminderData} from './reminders.mjs'
import {Card,Finish,Button} from './components/liquid-glass/finish'
import {MarkForm} from './marks.jsx'
import {ActivityForm} from './recording.jsx'
import {dayRows,finish as stopActivity} from './life.mjs'
import {native,feedback,pulse} from './mobile.mjs'
import {dismissTop} from './controls.jsx'
import {useEffect,useRef,useState,useMemo,useCallback} from 'react'
import {createRoot} from 'react-dom/client'
import {ChartNoAxesColumn,CalendarDays,ChevronDown,Flame,Plus,Clock4,BookOpen,Settings} from 'lucide-react'
import {GlassTabBar,GlassTabBarPanel} from './components/liquid-glass/glass-tab-bar'
import {Calendar,Dial,Timeline,Week,DateInput} from './planner.jsx'
import {Sheet,Form,Sleep,Insights,Settings as Preferences} from './sheets.jsx'
import {Editor,Journal} from './journal.jsx'
import {key,shift,pretty,start,plan,record,journalStats,emptyNote,hasText} from './model.mjs'

const choiceOptics={frostMix:1,saturation:1,borderAlpha:0.16,dark:{tintColor:'#37383f'}}
const storageKey='tymline.v1'
const nav=[['day','Planner',Clock4],['calendar','Calendar',CalendarDays],['journal','Journal',BookOpen],['insights','Insights',ChartNoAxesColumn]]
const items=nav.map(([value,label,Icon])=>({value,label,icon:<Icon strokeWidth={1.9}/>}))
const titles={block:'New time block',mark:'Reminder',bill:'Payment',settings:'Settings',new:'New task',edit:'Edit task',event:'New event',sleep:'Sleep'}
function load(){
  try{
    const json=native?.read?.()??localStorage.getItem(storageKey)
    return {data:json?JSON.parse(json):start(),persisted:true}
  }catch{return {data:start(),persisted:false}}
}
function App(){
  const [initial]=useState(load)
  const [state,save]=useState(initial.data)
  const [persisted,stored]=useState(initial.persisted)
  const [now,tick]=useState(()=>new Date())
  const today=key(now)
  const [day,setDay]=useState(today)
  const [filter,setFilter]=useState('All')
  const [reset,recenter]=useState(0)
  function goToday(){
    setDay(today)
    setFilter('All')
    recenter(n=>n+1)
    if(state.prefs.hidden?.length)save(s=>({...s,prefs:{...s.prefs,hidden:[]}}))
    goto('day')
  }
  const [tab,setTab]=useState('day')
  const [sheet,setSheet]=useState(null)
  const [editor,open]=useState(null)
  const [message,say]=useState('')
  const notice=useRef(),previous=useRef(today)
  const tasks=useMemo(()=>dayRows(state,day),[state.tasks,state.log,state.skip,state.activities,state.running,day,now])
  const rewards=useMemo(()=>journalStats(state.notes,today),[state.notes,today])
  const row=tasks.find(t=>t.id===sheet?.id)
  const task=row?.source?state.tasks.find(t=>t.id===row.source):row
  const count=rewards.streak
  const toast=text=>{clearTimeout(notice.current);say(text);notice.current=setTimeout(()=>say(''),2100)}
  const show=(type,id,any)=>setSheet({type,id,any})
  const [,refreshPermission]=useState(0)
  const close=()=>setSheet(null)
  const goto=value=>{if(tab!==value){pulse(2);setFilter('All')};setTab(value);close();window.scrollTo(0,0)}
  const add=any=>show('new',null,any)
  const edit=useCallback(t=>t.live?toast('Finish recording to edit'):show(t.actual?'actual':'edit',t.id),[])
  const entry=n=>{open(n);window.scrollTo(0,0)}
  const mark=useCallback((t,done)=>{
    if(t.event||done===t.done)return
    save(s=>record(s,t.on??day,t.source??t.id,done?(t.goal??1):0))
    pulse(done?1:0)
  },[day])
  const finish=()=>{open(null);window.scrollTo(0,0)}
  useEffect(()=>{
    feedback(state.prefs.haptics!==false)
    if(!initial.persisted)return
    const json=JSON.stringify(state)
    let ok=false
    try{if(native?.store){native.store(json);ok=true}}catch{}
    try{localStorage.setItem(storageKey,json);ok=true}catch{}
    stored(ok)
  },[state])
  useEffect(()=>{
    if(initial.persisted)native?.recording?.(state.running?.id||'',state.running?.start||0)
  },[state.running])
  useEffect(()=>{
    if(initial.persisted)native?.reminders?.(JSON.stringify(reminderData(state)))
  },[state.marks,state.tasks,state.log,state.skip])
  useEffect(()=>{
    window.syncRecording=()=>{
      refreshPermission(x=>x+1)
      native?.refreshAlerts?.()
      const requested=native?.requestedDay?.()
      if(requested){
        close();open(null);setTab('calendar');setDay(requested);setFilter('All');window.scrollTo(0,0)
      }
      save(s=>{
        const end=s.running&&native?.finished?.(s.running.id)
        return end?stopActivity(s,end):s
      })
    }
    window.syncRecording()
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
  const title=items.find(a=>a.value===tab).label
  const context={goto,open:show,state,save,now,day,setDay,today,toast,close,mark,edit,task,add,filter,setFilter}
  const shown=tab==='calendar'||filter==='All'?tasks:tasks.filter(t=>!t.event&&(filter==='Completed'?t.done:!t.done))
  const timeline=<Timeline {...context} tasks={shown} calendar={tab==='calendar'} full={state.prefs.full}/>
  function write(note){
    if(hasText(note)&&note.day!==day)setDay(note.day)
    save(s=>({...s,notes:[...(hasText(note)?[note]:[]),...s.notes.filter(n=>n.id!==note.id)]}))
  }
  function primary(){
    if(tab==='journal')entry(emptyNote(day))
    else if(tab==='insights')show('sleep')
    else show('choose')
  }
  const addName=tab==='calendar'?'Add to calendar':tab==='journal'?'New entry':tab==='insights'?'Sleep log':'Add to plan'
  const tools=<div className="tools row"><button className="streak" aria-label={count+' day journal streak. See insights'} onClick={()=>goto('insights')} data-glass-host=""><Finish/><Flame size={19}/>{count}</button>
    <button aria-label="Settings" className="round" onClick={()=>show('settings')} data-glass-host=""><Finish/><Settings size={21}/></button></div>
  return <>
    {!persisted&&<p role="alert" className="storage-error">Storage unavailable. Changes may be lost when you close Tymline.</p>}
    {editor?<Editor full={state.prefs.full} base={editor} close={finish} persisted={persisted} update={write} remove={n=>{save({...state,notes:state.notes.filter(b=>b.id!==n.id)});finish();toast('Entry deleted')}}/>:
    <div className="app">
      <header className="desktop-bar">
        <button className="brand" onClick={goToday}>
          <svg viewBox="0 0 40 40" width="35" height="35" fill="none" strokeWidth="7.5" strokeLinecap="round">
            <circle cx="20" cy="20" r="15" stroke="#488aff" strokeDasharray="48 100" transform="rotate(-87 20 20)"/>
            <circle cx="20" cy="20" r="15" stroke="#ad9aff" strokeDasharray="25 100" transform="rotate(139 20 20)"/>
          </svg>Tymline
        </button>
        <div className="row">{tools}<button className="primary" onClick={primary} data-glass-host=""><Finish tinted/><Plus size={19}/>{addName}</button></div>
      </header>
      <GlassTabBar aria-label="Main navigation" value={tab} onValueChange={goto} items={items}
        className="dock" surface="hybrid" style={{'--tab-bar-accent':'#488aff'}}>
        {items.map(item=><GlassTabBarPanel key={item.value} value={item.value} keepMounted={false}>
          {tab===item.value&&<main>
            <div data-glass-skip={sheet?'':undefined} className={'heading '+(tab==='day'?'with-week':'')}>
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
            {tab==='day'&&<div className="columns"><Dial {...context} tasks={shown} covered={!!sheet}/>{timeline}</div>}
            {tab==='calendar'&&<Calendar {...context} goto={goto} note={()=>{goto('journal');if(!state.notes.some(n=>n.day===day))entry(emptyNote(day))}}>{timeline}</Calendar>}
            {tab==='journal'&&<Journal full={state.prefs.full} rewards={rewards} notes={state.notes} day={day} open={entry} setDay={setDay}/>}
            {tab==='insights'&&<Insights {...context} open={show}/>}
          </main>}
        </GlassTabBarPanel>)}
      </GlassTabBar>
      <button className="fab" data-glass-skip="" aria-label={addName} onClick={primary} data-glass-host=""><Finish tinted/><Plus size={28}/></button>
      {sheet&&<Sheet key={sheet.type} title={sheet.title??(sheet.type==='choose'?'Add to '+pretty(day,{month:'short',day:'numeric'}):task?.actual?'Edit activity':task?.major?'Edit time block':task?.event?'Edit event':titles[sheet.type])} close={close}>
        {sheet.type==='choose'&&<div className="add-choices">
          {[
            ['new','Task','Middle ring · Walk, call',<RingKey index={1}/>],
            ['block','Time block','Outer ring · Work, school, gym',<RingKey index={0}/>],
            ['event','Event','Middle ring · Meeting',<CalendarDays size={23}/>],
            ['mark','Reminder',null,<Bell size={22}/>],
            ['bill','Payment',null,<CreditCard size={23}/>]
          ].map(([type,label,detail,icon])=><Card className="choice-card" surface="liquid" tint={0.91} blur={18} optics={choiceOptics} key={type}><button onClick={()=>show(type)}>
             <span className="kind-icon">{icon}</span><span><strong>{label}</strong>{detail&&<small>{detail}</small>}</span><ChevronRight size={16}/></button></Card>)}
        </div>}
        {['edit','new','block','event'].includes(sheet.type)&&<Form rename={title=>setSheet(current=>current&&current.type===sheet.type?{...current,title}:current)} block={sheet.type==='block'} event={sheet.type==='event'||!!task?.event&&!task?.major} {...context} day={row?.on??day} any={sheet.any}/>}
        {['bill','mark'].includes(sheet.type)&&<MarkForm payment={sheet.type==='bill'} {...context} markId={sheet.id}/>}
        {sheet.type==='actual'&&task&&<ActivityForm {...context}/>}
        {sheet.type==='settings'&&<Preferences {...context}/>}
        {sheet.type==='sleep'&&<Sleep {...context}/>}
      </Sheet>}
    </div>}
    {message&&<div role="status" className="toast" data-glass-skip="" data-glass-host=""><Finish floating/>{message}</div>}
  </>
}
createRoot(document.getElementById('root')).render(<GlassSurfaceProvider surface="hybrid"><App/></GlassSurfaceProvider>)
