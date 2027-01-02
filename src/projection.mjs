import {plannerRows} from './life.mjs'

// Schedule geometry is independent of completion. The projection lives for
// just one selected day, and only rows with nonzero values need a copy.
export function schedule(state,day,now){
  const rows=plannerRows({...state,log:{}},day,now)
  const completed=new WeakMap()
  function progress(log){
    return rows.map(t=>{
      if(t.actual)return t
      const value=log[t.on??day]?.[t.source??t.id]||0
      if(!value)return t
      const last=completed.get(t)
      if(last?.value===value)return last
      const changed={...t,value,done:value>=(t.goal??1)}
      completed.set(t,changed)
      return changed
    })
  }
  return {rows,progress}
}

// Immutable state branches share their serialized JSON between saves.
// No deferred writes. A replaced notes array releases its old serialized
// text, including when an entry is locked.
export function plannerEncoder(){
  const cache=new WeakMap()
  function encode(value){
    if(!value||typeof value!=='object')return JSON.stringify(value)
    if(!cache.has(value))cache.set(value,JSON.stringify(value))
    return cache.get(value)
  }
  return state=>{
    const parts=[]
    for(const key of Object.keys(state)){
      const json=encode(state[key])
      if(json!==undefined)parts.push(JSON.stringify(key)+':'+json)
    }
    return '{'+parts.join(',')+'}'
  }
}
