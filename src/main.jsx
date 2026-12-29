import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ChartNoAxesColumn,CalendarDays,ChevronDown,Flame,Settings2,Plus,Clock4,BookOpen,Pause,RotateCcw,Timer,CalendarCheck2,Settings,CalendarClock} from 'lucide-react'
import {GlassTabBar,GlassTabBarPanel} from './components/liquid-glass/glass-tab-bar'
import {Calendar,Dial,Timeline,Week,DateInput} from './planner.jsx'
import {Sheet,Form,Details,Sleep,Insights,Settings as Preferences,countdown} from './sheets.jsx'
import {Editor,Journal} from './journal.jsx'
import {key,shift,pretty,start,plan,record,streak,settle,emptyNote,hasText} from './model.mjs'

const storageKey='tymline.v1'
const nav=[['day','Planner',Clock4],['calendar','Calendar',CalendarDays],['journal','Journal',BookOpen],['insights','Insights',ChartNoAxesColumn]]
const items=nav.map(([value,label,Icon])=>({value,label,icon:<Icon strokeWidth={1.9}/>}))
const titles={settings:'Settings',new:'New task',edit:'Edit task',details:'Task details',sleep:'Sleep log'}
function load(){
  try{
    const json=localStorage.getItem(storageKey)
    return {data:json?JSON.parse(json):start(key(new Date())),persisted:true}
  }catch{return {data:start(key(new Date())),persisted:false}}
}
function App(){
  const [initial]=useState(load)
  const [state,save]=useState(initial.data)
  const [persisted,stored]=useState(initial.persisted)
  const [now,tick]=useState(()=>new Date())
  const today=key(now)
  const [day,setDay]=useState(today)
  const [tab,setTab]=useState('day')
  const [sheet,setSheet]=useState(null)
  const [editor,open]=useState(null)
  const [message,say]=useState('')
  const notice=useRef(),previous=useRef(today)
  const tasks=plan(state,day)
  const timer=state.timer
  const task=tasks.find(t=>t.id===sheet?.id)
  const count=streak(state,today)
  const toast=text=>{clearTimeout(notice.current);say(text);notice.current=setTimeout(()=>say(''),2100)}
  const show=(type,id,any)=>setSheet({type,id,any})
  const close=()=>setSheet(null)
  const goto=value=>{setTab(value);close();window.scrollTo(0,0)}
  const add=any=>show('new',null,any)
  const edit=t=>show('edit',t.id)
  const entry=n=>{open(n);window.scrollTo(0,0)}
  const mark=(t,done)=>{
    if(done===t.done)return
    save(record(state,day,t.id,done?t.goal:0))
    window.TymlineFeedback?.pulse(done?1:0)
    if(done&&tasks.every(b=>b.done||b.id===t.id))toast('Everything done for the day!')
  }
  const finish=()=>{open(null);window.scrollTo(0,0)}
  useEffect(()=>{
    if(!initial.persisted)return
    try{localStorage.setItem(storageKey,JSON.stringify(state));stored(true)}catch{stored(false)}
  },[state])
  useEffect(()=>{
    const refresh=()=>tick(new Date())
    const id=setInterval(refresh,timer?.end?500:10000)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',refresh)}
  },[timer?.end])
  useEffect(()=>{
    if(timer?.end && timer.end<=now.getTime()){
      save(s=>settle(s,now.getTime()))
      toast('Focus session complete')
      window.TymlineFeedback?.pulse(1)
    }
    if(previous.current!==today&&!sheet&&!editor){
      if(day===previous.current)setDay(today)
      previous.current=today
    }
  },[now,sheet,editor])
  useEffect(()=>{
    window.goBack=()=>{
      if(sheet)close()
      else if(editor)finish()
      else if(tab!=='day')goto('day')
      else if(day!==today)setDay(today)
      else return false
      return true
    }
    const escape=e=>{if(e.key==='Escape'&&!sheet)window.goBack()}
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[sheet,tab,editor,day,today])
  const title=tab==='day'?(day===today?'Today':day===shift(today,1)?'Tomorrow':day===shift(today,-1)?'Yesterday':pretty(day,{month:'short',day:'numeric'})):items.find(a=>a.value===tab).label
  const context={state,save,now,day,setDay,today,toast,close,mark,edit,task,add}
  const timeline=<Timeline {...context} tasks={tasks} full={state.prefs.full} edit={t=>show('details',t.id)} timer={timer}/>
  function write(note){
    save(s=>({...s,notes:[...(hasText(note)?[note]:[]),...s.notes.filter(n=>n.id!==note.id)]}))
  }
  function primary(){
    if(tab==='journal')entry(emptyNote(day))
    else if(tab==='insights')show('sleep')
    else add(false)
  }
  const addName=tab==='journal'?'New entry':tab==='insights'?'Sleep log':'Add task'
  const tools=<div className="tools row"><button className="streak" aria-label={count+' day streak. See insights'} onClick={()=>goto('insights')}><Flame size={19}/>{count}</button>
    <button aria-label="Settings" className="round" onClick={()=>show('settings')}><Settings size={21}/></button></div>
  return <>
    {!persisted&&<p role="alert" className="storage-error">Storage unavailable. Changes may be lost when you close Tymline.</p>}
    {editor?<Editor base={editor} close={finish} persisted={persisted} update={write} remove={n=>{save({...state,notes:state.notes.filter(b=>b.id!==n.id)});finish();toast('Entry deleted')}}/>:
    <div className="app">
      <header className="desktop-bar">
        <button className="brand" onClick={()=>{goto('day');setDay(today)}}>
          <svg viewBox="0 0 40 40" width="35" height="35" fill="none" strokeWidth="7.5" strokeLinecap="round">
            <circle cx="20" cy="20" r="15" stroke="#c2f96b" strokeDasharray="48 100" transform="rotate(-87 20 20)"/>
            <circle cx="20" cy="20" r="15" stroke="#ad9aff" strokeDasharray="25 100" transform="rotate(139 20 20)"/>
          </svg>Tymline
        </button>
        <div className="row">{tools}<button className="primary" onClick={primary}><Plus size={19}/>{addName}</button></div>
      </header>
      <GlassTabBar aria-label="Main navigation" value={tab} onValueChange={goto} items={items}
        className="dock" surface="hybrid" style={{'--tab-bar-accent':'#c2f96b'}}>
        {items.map(item=><GlassTabBarPanel key={item.value} value={item.value} keepMounted={false}>
          {tab===item.value&&<main>
            <div className={'heading '+(tab==='day'?'with-week':'')}>
              <div className="section-title">
                <div>
                  <div className="row"><h1>{title}</h1>
                  {day!==today&&<button className="back-today" onClick={()=>setDay(today)}>Today</button>}</div>
                  <DateInput day={day} setDay={setDay}>{pretty(day,{weekday:'long',month:'short',day:'numeric',...(day.slice(0,4)!==today.slice(0,4)?{year:'numeric'}:{})})}<ChevronDown size={14}/></DateInput>
                </div>{tools}
              </div>
              {tab==='day'&&<Week {...context}/>}
            </div>
            {tab==='day'&&<div className="columns"><Dial {...context} tasks={tasks}/>{timeline}</div>}
            {tab==='calendar'&&<Calendar {...context} goto={goto} note={()=>{goto('journal');if(!state.notes.some(n=>n.day===day))entry(emptyNote(day))}}>{timeline}</Calendar>}
            {tab==='journal'&&<Journal notes={state.notes} day={day} open={entry} setDay={setDay}/>}
            {tab==='insights'&&<Insights {...context} open={show}/>}
          </main>}
        </GlassTabBarPanel>)}
      </GlassTabBar>
      <button className="fab" aria-label={addName} onClick={primary}><Plus size={28}/></button>
      {timer&&<div className="timer-banner"><button onClick={()=>{setDay(timer.day);goto('day');show('details',timer.id)}}><Timer size={16}/>{countdown(timer,now)}{!timer.end&&<Pause size={13}/>}</button>
        <button aria-label="Reset timer" onClick={()=>save({...state,timer:null})}><RotateCcw size={15}/></button></div>}
      {sheet&&<Sheet title={titles[sheet.type]} close={close}>
        {['edit','new'].includes(sheet.type)&&<Form {...context} any={sheet.any}/>}
        {sheet.type==='details'&&task&&<Details {...context}/>}
        {sheet.type==='settings'&&<Preferences {...context}/>}
        {sheet.type==='sleep'&&<Sleep {...context}/>}
      </Sheet>}
    </div>}
    {message&&<div role="status" className="toast">{message}</div>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
