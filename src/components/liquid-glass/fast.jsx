import {Panel,Card,Finish,GlassToggle} from './finish'
import {useState,useRef,useEffect} from 'react'
import {Search,X,ChevronRight} from 'lucide-react'

// Keep the dock mounted when switching panels. Only its indicator moves.
export function GlassTabBar({items,value,onValueChange,className,children,'aria-label':label}){
  const drag=useRef(null), suppress=useRef(false)
  const index=items.findIndex(i=>i.value===value)
  function down(e){
    if(e.button!==0||!e.isPrimary)return
    suppress.current=false
    const box=e.currentTarget.getBoundingClientRect()
    drag.current={id:e.pointerId,x:e.clientX,left:box.left+8,w:(box.width-16)/items.length}
  }
  function move(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    if(!d.active&&Math.abs(d.x-e.clientX)<7)return
    if(!d.active){
      e.currentTarget.setPointerCapture(e.pointerId)
      d.active=true
      e.currentTarget.classList.add('sliding')
    }
    const pos=Math.max(0,Math.min(items.length-1,(e.clientX-d.left)/d.w-.5))
    d.index=Math.round(pos)
    e.currentTarget.style.setProperty('--drag-x',pos*d.w+'px')
  }
  function up(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    drag.current=null
    const list=e.currentTarget
    list.classList.remove('sliding')
    list.style.removeProperty('--drag-x')
    if(d.active&&e.type==='pointerup'){
      suppress.current=true
      onValueChange(items[d.index].value)
    }
  }
  function key(e){
    const i=({ArrowLeft:(index+items.length-1)%items.length,ArrowRight:(index+1)%items.length,Home:0,End:items.length-1})[e.key]
    if(typeof i!=='number')return
    e.preventDefault()
    e.currentTarget.querySelectorAll('button')[i].focus()
    onValueChange(items[i].value)
  }
  return <>{children}<div className={className}>
    <div role="tablist" aria-label={label} data-glass-host="" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}><Finish floating/>
      <span aria-hidden data-glass-highlight="" style={{transform:'translate3d(var(--drag-x, calc('+index+' * (100% - 8px))),0,0)'}}/>
      {items.map(item=><button type="button" role="tab" key={item.value} id={'tab-'+item.value}
        aria-selected={item.value===value} tabIndex={item.value===value?0:-1}
        onClick={e=>{if(!suppress.current||!e.detail)onValueChange(item.value)}}>
        <span aria-hidden>{item.icon}</span><span>{item.label}</span></button>)}
    </div></div></>
}
export function GlassTabBarPanel({value,children}){
  return children?<div role="tabpanel" aria-labelledby={'tab-'+value} style={{display:'contents'}}>{children}</div>:null
}

export function GlassSearch({className,label,placeholder,layers,onAction}){
  const [query,set]=useState(''),[open,show]=useState(false)
  const input=useRef()
  const words=query.toLowerCase().trim().split(/\s+/)
  const results=open?layers[0].items.filter(item=>{
    const text=[item.label,item.description,...item.keywords].join(' ').toLowerCase()
    return words.every(w=>text.includes(w))
  }):[]
  return <div className={className} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}
    onKeyDown={e=>{if(e.key==='Escape'&&open){e.stopPropagation();show(false);input.current.blur()}
      if(e.key==='Enter'&&e.target===input.current&&results.length)onAction(results[0])
      if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const list=[input.current,...e.currentTarget.querySelectorAll('.search-list button')];list[(list.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+list.length)%list.length]?.focus()}}}>
    <div className="search-box" data-glass-host=""><Finish/><Search size={19}/><input ref={input} aria-label={label} placeholder={placeholder} value={query} onFocus={()=>show(true)} onChange={e=>{set(e.target.value);show(true)}}/>
      {query&&<button aria-label="Clear search" onClick={()=>{set('');input.current.focus()}}><X size={17}/></button>}</div>
    {open&&<Panel className="search-list">{results.map(item=><button key={item.value} onMouseDown={e=>e.preventDefault()} onClick={()=>onAction(item)}><strong>{item.label}</strong><small>{item.description}</small></button>)}{!results.length&&<small>No entries found</small>}</Panel>}
  </div>
}

// Only move the thumb during drag. Mutate data on a completed gesture,
 // never on cancellation, focus changes, or a tap on the track.
export function GlassSlideToConfirm({children,onConfirm}){
  const drag=useRef(),busy=useRef(false)
  const [armed,arm]=useState(false)
  useEffect(()=>{if(armed){const id=setTimeout(()=>arm(false),3000);return()=>clearTimeout(id)}},[armed])
  function finish(){
    if(busy.current)return
    busy.current=true
    try{onConfirm()}finally{busy.current=false;arm(false)}
  }
  function move(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    d.x=Math.min(d.max,Math.max(0,e.clientX-d.start))
    e.currentTarget.style.transform='translate3d('+d.x+'px,0,0)'
  }
  function end(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    if(e.type==='pointerup')move(e)
    drag.current=null
    e.currentTarget.style.transform=''
    if(e.type==='pointerup'&&d.max>0&&d.x>=d.max*.91)finish()
  }
  return <div className="slide-track" data-glass-host=""><Finish/>
    <span aria-live="polite">{armed?'Activate again to confirm':children}</span>
    <button type="button" aria-label={armed?'Activate again to confirm':children}
      onClick={e=>{if(e.detail===0){if(armed)finish();else arm(true)}}}
      onPointerDown={e=>{if(e.button!==0||!e.isPrimary)return
        const el=e.currentTarget
        drag.current={id:e.pointerId,start:e.clientX,x:0,max:el.parentElement.clientWidth-el.offsetWidth-8}
        el.setPointerCapture(e.pointerId)}}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><ChevronRight/></button>
  </div>
}
