import {GlassLayer} from './components/liquid-glass/glass-layer'
import {useOutside} from './controls.jsx'
import {useState,useLayoutEffect,useRef} from 'react'
import {ChevronLeft,ChevronDown,Check,Trash2,ArrowUp,ArrowDown,Type,Heading2,Quote,List,SquareCheckBig,Plus,NotebookPen,Search,Minus,CalendarDays,Copy,Ellipsis,BookOpen} from 'lucide-react'
import {blank,hasText,emptyNote,pretty,uid} from './model.mjs'
import {DateInput} from './planner.jsx'

const formats={text:[Type,'Text'],heading:[Heading2,'Heading'],bullet:[List,'Bullet list'],todo:[SquareCheckBig,'To-do'],quote:[Quote,'Quote'],divider:[Minus,'Divider']}
const placeholder={heading:'Heading',text:'Start writing…',bullet:'List item',todo:'To-do',quote:'Quote'}
function Block({block:b,change,keyboard,focus,menu}){
  const ref=useRef()
  useLayoutEffect(()=>{
    if(ref.current){ref.current.style.height='0px';ref.current.style.height=ref.current.scrollHeight+'px'}
  },[b.text,b.kind])
  return <div className={'block '+b.kind+(b.checked&&b.kind==='todo'?' checked':'')}>
    <button type="button" className="more" aria-label="Block options" onClick={menu}><Ellipsis size={17}/></button>
    {b.kind==='todo'&&<button className="todo-check" aria-pressed={b.checked} aria-label="Toggle to-do" onClick={()=>change({checked:!b.checked})}>{b.checked&&<Check size={14}/>}</button>}
    {b.kind==='bullet'&&<b>•</b>}
    {b.kind==='divider'?<hr/>:<textarea ref={ref} rows={1} id={'block-'+b.id} aria-label={formats[b.kind][1]+' block'} placeholder={placeholder[b.kind]}
      value={b.text} onFocus={focus} onKeyDown={keyboard} onChange={e=>change({text:e.target.value})}/>}
  </div>
}
export function Editor({base,update,close,remove,persisted}){
  const [note,set]=useState(base),[active,select]=useState(0),[menu,toggle]=useState(false)
  const [showTitle,revealTitle]=useState(!hasText(base)||!!base.title.trim())
  const [confirm,ask]=useState(false)
  const pending=useRef(null)
  useOutside(menu,'.block-menu,.more',()=>toggle(false))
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
    const next=[...blocks]
    next.splice(active+delta,0,...next.splice(active,1))
    commit(next,active+delta)
  }
  function keyboard(e,i){
    if(e.nativeEvent.isComposing)return
    const b=blocks[i]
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
  return <div className="editor">
    <header className="section-title">
      <button onClick={close}><ChevronLeft size={20}/>Journal</button>
      <small>{!persisted?'Storage unavailable':hasText(note)?'Saved on device':'Draft'}</small>
      <button className="round" aria-label="Delete entry" onClick={()=>ask(!confirm)} data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/><Trash2 size={18}/></button>
    </header>
    {confirm&&<div className="confirm"><span>Delete this entry?</span><button onClick={()=>ask(false)}>Cancel</button><button className="danger" onClick={()=>remove(note)}>Delete</button></div>}
    <DateInput day={note.day} setDay={day=>patch({day})}><CalendarDays size={16}/>{pretty(note.day)}<ChevronDown size={16}/></DateInput>
    {showTitle?<input autoFocus={!note.title} className="note-title" aria-label="Entry title" placeholder="Title" value={note.title} onChange={e=>patch({title:e.target.value})} onKeyDown={e=>{if(e.key==='Enter')document.getElementById('block-'+blocks[0].id)?.focus()}}/>:<button className="add-title" onClick={()=>revealTitle(true)}>+ Title</button>}
    <div className="page-blocks">
      {blocks.map((b,i)=><Block key={b.id} block={b} change={p=>change(i,p)} keyboard={e=>keyboard(e,i)}
        focus={()=>{select(i);if(active!==i)toggle(false)}} menu={()=>{select(i);toggle(active!==i||!menu)}}/>)}
      <button className="add-line" onClick={()=>insert('text','',blocks.length-1)}><Plus size={17}/>Add block</button>
    </div>
    <div className="journal-tools" data-glass-host=""><GlassLayer surface="hybrid" floating swell={false} flash={0.14}/>
      {menu&&<div className="block-menu">
        <div className="section-title"><b>Block {active+1}</b><button onClick={()=>toggle(false)}>Close</button></div>
        <div className="format-grid">{Object.entries(formats).map(([id,[Icon,name]])=><button key={id} aria-pressed={blocks[active].kind===id} onClick={()=>format(id)}><Icon size={18}/>{name}</button>)}</div>
        <div className="row"><button disabled={active===0} onClick={()=>move(-1)}><ArrowUp size={17}/>Up</button>
          <button disabled={active===blocks.length-1} onClick={()=>move(1)}><ArrowDown size={17}/>Down</button>
          <button aria-label="Duplicate block" onClick={()=>{const next=[...blocks];next.splice(active+1,0,{...blocks[active],id:uid()});commit(next,active+1)}}><Copy size={17}/></button>
          <button className="danger" aria-label="Delete block" onClick={()=>commit(blocks.filter((_,i)=>active!==i),active-1)}><Trash2 size={17}/></button></div>
      </div>}
      <div className="tool-row"><button aria-label="Insert block" onClick={()=>insert()}><Plus/></button>
        {Object.entries(formats).slice(0,5).map(([id,[Icon,name]])=><button aria-label={name} key={id} aria-pressed={blocks[active].kind===id} onMouseDown={e=>e.preventDefault()} onClick={()=>format(id)}><Icon size={20}/></button>)}
        <button className="finish" onClick={close}>Done</button></div>
    </div>
  </div>
}

export function Journal({rewards,notes,day,open,setDay}){
  const [q,query]=useState('')
  const filtered=notes.filter(n=>(n.title+' '+n.blocks.map(b=>b.text).join(' ')).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>b.day.localeCompare(a.day)||b.updated-a.updated)
  const selected=filtered.filter(n=>n.day===day),other=filtered.filter(n=>n.day!==day)
  const preview=n=><button className="note-card" key={n.id} onClick={() =>{setDay(n.day);open(n)}} data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/>
    <small>{pretty(n.day,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</small>
    {n.title.trim()&&<h3>{n.title}</h3>}<p>{n.blocks.map(b=>b.text).filter(Boolean).join(' · ')}</p></button>
  return <div className="journal">
    <div className="journal-score">{rewards.points} points · {rewards.streak} day streak</div>
    <label className="search" data-glass-host=""><GlassLayer surface="hybrid" swell={false} flash={0.14}/><Search size={20}/><input type="search" aria-label="Search entries" placeholder="Search entries" value={q} onChange={e=>query(e.target.value)}/></label>
    <div className="section-title">
      <DateInput day={day} setDay={setDay}><h2>{pretty(day,{month:'long',day:'numeric'})}</h2><ChevronDown size={17}/></DateInput>
      <button onClick={()=>open(emptyNote(day))}><Plus size={17}/> New entry</button>
    </div>
    <div className="entries">{selected.map(preview)}</div>
    {!!other.length&&<><h2>Other dates</h2><div className="entries">{other.map(preview)}</div></>}
    {!filtered.length&&q&&<p className="empty">No matching entries</p>}
  </div>
}
