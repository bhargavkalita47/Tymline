import {useBatches} from './batches'
import {Pane,ChoiceCard} from './pieces'
import {Grip} from './block-drag'
import {journalGroups,stamp} from './journal-time.mjs'
import {Card,Finish,Checkbox,Button} from './components/liquid-glass/finish'
import {GlassSearch} from './components/liquid-glass/glass-search'
import {useOutside,Confirm} from './controls.jsx'
import {useMemo,useState,useLayoutEffect,useRef} from 'react'
import {LockKeyhole,LockKeyholeOpen,ChevronLeft,ChevronDown,Check,Trash2,ArrowUp,ArrowDown,Type,Heading2,Quote,List,SquareCheckBig,Plus,NotebookPen,Search,Minus,CalendarDays,Copy,BookOpen} from 'lucide-react'
import {blank,hasText,emptyNote,pretty,uid} from './model.mjs'
import {DateInput} from './planner.jsx'

const formats={text:[Type,'Text'],heading:[Heading2,'Heading'],bullet:[List,'Bullet list'],todo:[SquareCheckBig,'To-do'],quote:[Quote,'Quote'],divider:[Minus,'Divider']}
const placeholder={heading:'Heading',text:'Start writing…',bullet:'List item',todo:'To-do',quote:'Quote'}
function Block({block:b,change,keyboard,focus,menu,begin,reorder}){
  const ref=useRef()
  useLayoutEffect(()=>{
    if(ref.current){ref.current.style.height='0px';ref.current.style.height=ref.current.scrollHeight+'px'}
  },[b.text,b.kind])
  return <div className={'block '+b.kind+(b.checked&&b.kind==='todo'?' checked':'')}>
    <Grip {...{menu,begin,reorder}}/>
    {b.kind==='todo'&&<div className="complete-task"><Checkbox label="Toggle to-do" theme="dark" checked={!!b.checked} onChange={checked=>change({checked})}/></div>}
    {b.kind==='bullet'&&<b>•</b>}
    {b.kind==='divider'?<hr/>:<textarea ref={ref} rows={1} id={'block-'+b.id} aria-label={formats[b.kind][1]+' block'} placeholder={placeholder[b.kind]}
      value={b.text} onFocus={focus} onKeyDown={keyboard} onChange={e=>change({text:e.target.value})}/>}
  </div>
}
export function Editor({full,base,update,close,remove,privateNote,lock,persisted}){
  const [note,set]=useState(base),[active,select]=useState(0),[menu,toggle]=useState(false)
  const [showTitle,revealTitle]=useState(!hasText(base)||!!base.title.trim())
  const [locking,showLock]=useState(false)
  const [confirm,ask]=useState(false)
  const [removed,remember]=useState(null)
  function drop(from,to){
    const next=[...blocks]
    next.splice(to,0,...next.splice(from,1))
    select(to)
    toggle(false)
    patch({blocks:next})
  }
  function deleteBlock(){
    const next=blocks.filter((_,i)=>i!==active)
    if(!next.length)next.push(blank())
    remember({block:blocks[active],at:active,placeholder:blocks.length===1?next[0].id:null})
    toggle(false)
    select(Math.max(0,active-1))
    patch({blocks:next})
  }
  function undoDelete(){
    const next=blocks.filter(b=>b.id!==removed.placeholder||b.text||b.kind!=='text')
    next.splice(removed.at,0,removed.block)
    commit(next,removed.at)
    remember(null)
  }
  const pending=useRef(null)
  useOutside(menu,'.planner-pane,.more',()=>toggle(false))
  useOutside(confirm,'.confirm,[aria-label="Delete entry"]',()=>ask(false))
  const blocks=note.blocks
  function patch(p){
    const n={...note,...p,updated:Date.now()}
    set(n)
    update(n)
  }
  function change(i,p){
    const next=blocks.map((b,k)=>k===i?{...b,...p}:b)
    if(p.text==='/'||blocks[i].text==='/')toggle(p.text==='/')
    patch({blocks:next})
  }
  useLayoutEffect(()=>{
    if(!pending.current)return
    const {id,pos}=pending.current
    const el=document.getElementById('block-'+id)
    el?.focus()
    if(el)el.setSelectionRange(pos??el.value.length,pos??el.value.length)
    pending.current=null
  },[blocks])
  function commit(next,i,pos){
    if(!next.length)next=[blank()]
    i=Math.max(0,Math.min(i,next.length-1))
    pending.current={id:next[i].id,pos}
    select(i)
    toggle(false)
    patch({blocks:next})
  }
  function insert(kind='text',text='',at=active){
    commit([...blocks.slice(0,at+1),blank(kind,text),...blocks.slice(at+1)],at+1)
  }
  function format(kind){
    const b=blocks[active],next=[...blocks]
    if(kind==='divider'&&b.text&&b.text!=='/'){
      next.splice(active+1,0,blank('divider'),blank())
      commit(next,active+2)
    }else{
      next[active]={...b,kind,text:b.text==='/'?'':b.text}
      if(kind==='divider')next.splice(active+1,0,blank())
      commit(next,active+(kind==='divider'?1:0))
    }
  }
  function move(delta){
    drop(active,active+delta)
  }
  function keyboard(e,i){
    if(e.nativeEvent.isComposing)return
    const b=blocks[i]
    if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      const to=i+(e.key==='ArrowUp'?-1:1)
      if(to>=0&&to<blocks.length)drop(i,to)
      return
    }
    if(e.key==='Enter'&&!e.shiftKey){
      e.preventDefault()
      if(!b.text&&b.kind!=='text')return format('text')
      const next=[...blocks]
      next[i]={...b,text:b.text.slice(0,e.target.selectionStart)}
      next.splice(i+1,0,blank(['todo','bullet'].includes(b.kind)?b.kind:'text',b.text.slice(e.target.selectionEnd)))
      commit(next,i+1,0)
    }else if(e.key==='Backspace'&&e.target.selectionStart===0&&e.target.selectionEnd===0){
      if(b.kind!=='text'){e.preventDefault();format('text')}
      else if(i>0){
        e.preventDefault()
        const next=[...blocks],prev=next[i-1]
        if(prev.kind==='divider')next.splice(i-1,1)
        else {next[i-1]={...prev,text:prev.text+b.text};next.splice(i,1)}
        commit(next,i-1,prev.text.length)
      }
    }else if(e.key==='Escape'&&menu){e.stopPropagation();toggle(false)}
  }
  return <div className="editor" data-glass-skip={menu?"":undefined}>
    <header className="section-title">
      <button onClick={close}><ChevronLeft size={20}/>Journal</button>
      <small>{!persisted?'Storage unavailable':hasText(note)?'Saved':hasText(base)?'Original kept':'Draft'}</small>
      {window.JournalLock&&<button className="round" disabled={!hasText(note)||!persisted} aria-label={privateNote?'Remove lock':'Lock entry'} onClick={()=>{ask(false);showLock(!locking)}} data-glass-host=""><Finish/>{privateNote?<LockKeyhole size={18} style={{color:'var(--accent)'}}/>:<LockKeyholeOpen size={18}/>}</button>}
      <button className="round" aria-label="Delete entry" onClick={()=>{showLock(false);ask(!confirm)}} data-glass-host=""><Finish/><Trash2 size={18}/></button>
    </header>
    {locking&&<div className="lock-choice">
      <p>{privateNote?'Anyone using Tymline will be able to read this entry.':'Only this installation can open locked entries. Uninstalling Tymline, clearing its data or removing your screen lock can make them unreadable, even in backups.'}</p>
      <div className="row"><button onClick={()=>showLock(false)}>Cancel</button>
      <Button material="tinted" disabled={!hasText(note)} onClick={()=>{showLock(false);lock(note)}}>{privateNote?'Remove lock':'Lock entry'}</Button></div>
    </div>}
    {confirm&&<Confirm label="Slide to delete entry" cancel={()=>ask(false)} action={()=>remove(note)}/>}
    <div className="row" style={{flexWrap:"wrap",gap:10}}><DateInput day={note.day} setDay={day=>patch({day})}><CalendarDays size={16}/>{pretty(note.day)}<ChevronDown size={16}/></DateInput><small>{stamp(note,full)}</small></div>
    {showTitle?<input autoFocus={!note.title} className="note-title" aria-label="Entry title" placeholder="Title" value={note.title} onChange={e=>patch({title:e.target.value})} onKeyDown={e=>{if(e.key==='Enter')document.getElementById('block-'+blocks[0].id)?.focus()}}/>:<button className="add-title" onClick={()=>revealTitle(true)}>+ Title</button>}
    <div className="page-blocks">
      {blocks.map((b,i)=><Block key={b.id} block={b} begin={()=>{select(i);toggle(false)}} reorder={to=>drop(i,to)} change={p=>change(i,p)} keyboard={e=>keyboard(e,i)}
        focus={()=>{select(i);if(active!==i)toggle(false)}} menu={()=>{select(i);toggle(active!==i||!menu)}}/>)}
      <button className="add-line" onClick={()=>insert('text','',blocks.length-1)}><Plus size={17}/>Add block</button>
    </div>
    {menu&&<Pane title={'Block '+(active+1)} close={()=>toggle(false)}>
      <div className="block-choices">
        <ChoiceCard><button onClick={()=>insert('text','',active-1)}><Plus/>Add above</button></ChoiceCard>
        <ChoiceCard><button onClick={()=>insert()}><Plus/>Add below</button></ChoiceCard>
        {Object.entries(formats).map(([id,[Icon,name]])=><ChoiceCard key={id}>
          <button aria-pressed={blocks[active].kind===id} onClick={()=>format(id)}><Icon/>{name}{blocks[active].kind===id&&<Check className="chosen"/>}</button>
        </ChoiceCard>)}
        <ChoiceCard><button disabled={active===0} onClick={()=>move(-1)}><ArrowUp/>Up</button></ChoiceCard>
        <ChoiceCard><button disabled={active===blocks.length-1} onClick={()=>move(1)}><ArrowDown/>Down</button></ChoiceCard>
        <ChoiceCard><button aria-label="Duplicate block" onClick={()=>{const next=[...blocks];next.splice(active+1,0,{...blocks[active],id:uid()});commit(next,active+1)}}><Copy/>Duplicate</button></ChoiceCard>
        <ChoiceCard><button className="remove-block" aria-label="Delete block" onClick={deleteBlock}><Trash2/>Delete</button></ChoiceCard>
      </div>
    </Pane>}
    <div className="journal-tools" data-glass-host=""><Finish floating/>
      {removed&&!menu&&<div className="block-recovery"><span role="status">Block removed</span><button onClick={undoDelete}>Undo</button><button aria-label="Dismiss undo" onClick={()=>remember(null)}>×</button></div>}
      <div className="tool-row"><button aria-label="Insert block" onClick={()=>insert()}><Plus/></button>
        {Object.entries(formats).slice(0,5).map(([id,[Icon,name]])=><button aria-label={name} key={id} aria-pressed={blocks[active].kind===id} onMouseDown={e=>e.preventDefault()} onClick={()=>format(id)}><Icon size={20}/></button>)}
        <Button material="tinted" className="finish" onClick={close}>Done</Button></div>
    </div>
  </div>
}

export function Journal({full,rewards,notes,day,open,setDay}){
  const groups=useMemo(()=>journalGroups(notes,day),[notes,day])
  const [limit,more]=useBatches(notes.length,day,16)
  const visible=useMemo(()=>{
    let left=limit
    const batch=[]
    for(const [date,entries] of groups){
      if(!left)break
      const page=entries.slice(0,left)
      batch.push([date,page])
      left-=page.length
    }
    return batch
  },[limit,groups])
  const stamps=useMemo(()=>new Map(notes.map(n=>[n,stamp(n,full)])),[notes,full])
  const results=useMemo(()=>groups.flatMap(([,entries])=>entries).filter(n=>!n.sealed).map(n=>{
    const body=n.blocks.map(b=>b.text.trim()).filter(Boolean).join(' ')
    return {value:n.id,label:n.title.trim()||body,description:[pretty(n.day),stamps.get(n)].filter(Boolean).join(' · '),keywords:[body]}
  }),[groups,stamps])
  const preview=n=><Card className="note-card" key={n.id}><button data-entry={n.id} onClick={e=>{setDay(n.day);open(n,e.currentTarget)}}>
    {stamps.get(n)&&<small>{stamps.get(n)}</small>}
    {n.sealed?<span className="row"><LockKeyhole size={17}/>Locked entry</span>:<>
    {n.title.trim()&&<h3>{n.title}</h3>}<p>{n.blocks.map(b=>b.text).filter(Boolean).join(' · ')}</p></>}</button></Card>
  return <div className="journal">
    <div className="journal-score">{rewards.points} points · {rewards.streak} day streak</div>
    {results.length>0&&<GlassSearch className="journal-search" label="Search entries" placeholder="Search entries" surface="hybrid"
      layers={[{value:'entries',label:'Journal',icon:<BookOpen/>,items:results}]}
      onAction={item=>{const n=notes.find(n=>n.id===item.value);if(n){setDay(n.day);open(n)}}}/> }
    {(!groups.length||groups[0][0]!==day)&&<button className="write-entry" data-glass-host="" onClick={()=>open(emptyNote(day))}><Finish/><NotebookPen size={19}/>New entry</button>}
    {visible.map(([date,entries])=><section key={date} className="entry-group">
      <h2 style={{fontSize:18,margin:'22px 0 12px'}}>{pretty(date,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</h2>
      <div className="entries">{entries.map(preview)}</div>
    </section>)}
    {more}
  </div>
}
