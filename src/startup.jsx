import {useState,useRef,useEffect,useLayoutEffect,startTransition} from 'react'
import {native} from './mobile.mjs'

// Prepare only the visible screen on the critical path. A tap always takes
// priority over speculative work, including on WebViews without idle callbacks.
function idle(work){
  if(window.requestIdleCallback){
    const job=requestIdleCallback(work)
    return ()=>cancelIdleCallback(job)
  }
  const frame=requestAnimationFrame(work)
  return ()=>cancelAnimationFrame(frame)
}
export function useStartup(tab,occupied){
  const [warm,prepare]=useState(()=>new Set([tab]))
  useLayoutEffect(()=>{
    if(!warm.has(tab))prepare(prev=>new Set([...prev,tab]))
  },[tab])
  useEffect(()=>{
    let disposed=false,frame
    // Font metrics must be final before the first measured dial is revealed.
    // A failed font resolves too, using the system font.
    const reveal=()=>{
      if(disposed)return
      frame=requestAnimationFrame(()=>{
        frame=requestAnimationFrame(()=>{
          document.getElementById('launch')?.remove()
          performance.mark('tymline-ready')
          native?.ready?.()
        })
      })
    }
    if(document.fonts)document.fonts.load('500 15px Inter').then(reveal,reveal)
    else reveal()
    return ()=>{disposed=true;cancelAnimationFrame(frame)}
  },[])
  useEffect(()=>{
    if(occupied)return
    const next=['calendar','journal','insights','day'].find(id=>!warm.has(id))
    if(!next)return
    return idle(()=>startTransition(()=>prepare(prev=>new Set([...prev,next]))))
  },[warm,occupied])
  return warm
}

// Only the active main is in the document. Retain the portal nodes between
// visits, out of layout, focus order, hit testing and glass snapshots.
export function Slot({host}){
  const ref=useRef()
  useLayoutEffect(()=>{
    ref.current.appendChild(host)
    host.dispatchEvent(new Event('resume-screen'))
    return ()=>{
      host.dispatchEvent(new Event('pause-screen'))
      host.remove()
    }
  },[host])
  return <div ref={ref} className="screen-slot"/>
}
