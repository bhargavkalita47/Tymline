import {useLayoutEffect,useRef} from 'react'
import {stepSpring} from './components/liquid-glass/controls/glass/physics'

// Spatial movement can settle with a slight overshoot. Opacity always stays bounded.
function frames(scale,y,omega,damping){
  const s={x:0,v:0}
  return Array.from({length:21},(_,i)=>{
    if(i)stepSpring(s,1,omega,damping,1/60)
    const remaining=i===20?0:1-s.x
    return {scale:String(1-scale*remaining),translate:'0 '+y*remaining+'px'}
  })
}
const spatial={settle:frames(.034,5,29,.82),select:frames(.09,0,34,.7),check:frames(.055,0,34,.62)}
export function useMotion(value,kind='settle',onMount=false){
  const ref=useRef(null),previous=useRef(value),first=useRef(true)
  useLayoutEffect(()=>{
    const run=first.current?onMount:previous.current!==value
    first.current=false
    previous.current=value
    const node=ref.current
    if(!run||!node?.animate||document.documentElement.classList.contains('quiet')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const move=node.animate(spatial[kind],{duration:333})
    const fade=node.animate([{opacity:kind==='settle'?.4:.85},{opacity:1}],{duration:145,easing:'cubic-bezier(.2,0,0,1)'})
    return ()=>{move.cancel();fade.cancel()}
  },[value,kind])
  return ref
}
