import {useRef,useEffect} from 'react'
import {GripVertical} from 'lucide-react'
import {pulse,pageScroller} from './mobile.mjs'

// Capture only the grip. Text selection and scrolling stay native on the rest of the page.
export function Grip({menu,reorder,begin}){
  const gesture=useRef(null),suppress=useRef(false)
  function end(commit){
    const g=gesture.current
    if(!g)return
    gesture.current=null
    clearTimeout(g.timer)
    cancelAnimationFrame(g.frame)
    if(!g.active)return
    g.el.style.transform=''
    g.el.classList.remove('lifted')
    for(const row of g.others)row.style.transform=''
    g.line.remove()
    if(commit&&g.from!==g.to){reorder(g.to);pulse(1)}
  }
  useEffect(()=>()=>end(false),[])
  function down(e){
    if(e.button!==0||gesture.current)return
    const handle=e.currentTarget,el=handle.closest('.block')
    handle.setPointerCapture(e.pointerId)
    suppress.current=false
    const g=gesture.current={id:e.pointerId,el,y:e.clientY,start:e.clientY}
    g.timer=setTimeout(()=>{
      const rows=[...el.parentElement.querySelectorAll(':scope > .block')]
      if(rows.length<2)return
      g.active=suppress.current=true
      g.from=g.to=rows.indexOf(el)
      begin()
      pulse(2)
      document.activeElement?.blur()
      const others=g.others=rows.filter(row=>row!==el)
      g.line=document.createElement('div')
      g.line.className='drop-line'
      document.body.appendChild(g.line)
      el.classList.add('lifted')
      const grab=g.start-el.getBoundingClientRect().top
      const tick=g.tick=()=>{
        if(gesture.current!==g)return
        const bottom=innerHeight-115
        const scroll=g.y<62?Math.max(-11,(g.y-62)/4):g.y>bottom?Math.min(11,(g.y-bottom)/4):0
        if(scroll)pageScroller().scrollBy(0,scroll)
        const rects=others.map(row=>{
          const r=row.getBoundingClientRect()
          const top=r.top-(g.shifts?.get(row)||0)
          return {top,bottom:top+r.height,height:r.height,left:r.left,width:r.width}
        })
        const to=rects.filter(r=>g.y>r.top+r.height/2).length
        if(g.to!==to){g.to=to;pulse(2)}
        const height=el.offsetHeight
        g.shifts=new Map()
        others.forEach((row,i)=>{
          const shift=i>=g.from&&i<to?-height:i>=to&&i<g.from?height:0
          g.shifts.set(row,shift)
          row.style.transform=shift?'translateY('+shift+'px)':''
        })
        const r=to>g.from?rects[to-1]:rects[to]
        if(to===g.from)g.line.style.display='none'
        else Object.assign(g.line.style,{display:'block',top:(to>g.from?r.bottom:r.top)+'px',left:r.left+'px',width:r.width+'px'})
        const base=el.getBoundingClientRect().top-(g.offset||0)
        g.offset=g.y-grab-base
        el.style.transform='translateY('+g.offset+'px)'
        g.frame=requestAnimationFrame(tick)
      }
      tick()
    },280)
  }
  return <button type="button" className="more" aria-label="Block options" aria-description="Hold and drag to reorder" onContextMenu={e=>e.preventDefault()}
    onPointerDown={down} onPointerMove={e=>{
      const g=gesture.current
      if(g?.id!==e.pointerId)return
      g.y=e.clientY
      if(!g.active&&Math.abs(g.y-g.start)>10){suppress.current=true;end(false)}
    }} onPointerUp={e=>{
      const g=gesture.current
      if(e.pointerId!==g?.id)return
      if(g.active){cancelAnimationFrame(g.frame);g.y=e.clientY;g.tick()}
      end(true)
    }} onPointerCancel={()=>end(false)} onLostPointerCapture={()=>end(false)}
    onClick={e=>{if(!suppress.current||e.detail===0)menu();suppress.current=false}}><GripVertical size={18}/></button>
}
