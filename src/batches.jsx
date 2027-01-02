import {useState,useEffect,useRef} from 'react'

// Keep a long history out of the initial render. No scroll listener, polling
// or eager creation of a canvas per saved item. The next group is attached
// roughly a screen before it is needed. Also works with keyboard navigation.
export function useBatches(count,key,size=12){
  const [range,setRange]=useState({key,end:size})
  const end=range.key===key?range.end:size
  const anchor=useRef()
  const more=()=>setRange({key,end:end+size})
  useEffect(()=>{
    if(range.key!==key)setRange({key,end:size})
    const el=anchor.current
    if(!el||end>=count||!window.IntersectionObserver)return
    const observer=new IntersectionObserver(entries=>{
      if(entries[entries.length-1].isIntersecting){
        observer.disconnect()
        more()
      }
    },{rootMargin:'900px 0px'})
    observer.observe(el)
    return ()=>observer.disconnect()
  },[count,end,key])
  return [end,end<count?<button ref={anchor} type="button" className="more-rows" onClick={more}>Show more</button>:null]
}
