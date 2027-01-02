import {useState,useLayoutEffect,useRef} from 'react'

const prefix='tymline.draft.'
export function clearDrafts(){
  try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k)}catch{}
}
// Keep each date and occurrence independent. Reject stale edits after a data change.
export function useDraft(id,original){
  const storage=prefix+id
  const fingerprint=JSON.stringify(original||null)
  const [resume,setResume]=useState(()=>{
    try{
      const entry=JSON.parse(localStorage.getItem(storage))
      if(entry&&entry.source===fingerprint&&entry.expires>Date.now())return entry.data
      localStorage.removeItem(storage)
    }catch{}
    return null
  })
  const first=useRef(null)
  function clear(){
    try{localStorage.removeItem(storage)}catch{}
    first.current=null
    setResume(null)
  }
  function persist(data){
    const value=JSON.stringify(data)
    first.current??=value
    if(first.current===value&&!resume)return
    try{localStorage.setItem(storage,JSON.stringify({data,source:fingerprint,expires:Date.now()+7*86400000}))}catch{}
  }
  return {resume,clear,persist}
}
export function KeepDraft({draft,data,reset}){
  const value=JSON.stringify(data)
  useLayoutEffect(()=>{draft.persist(data)},[value])
  return draft.resume?<div className="draft"><span>Draft restored</span><button type="button" onClick={()=>{draft.clear();reset()}}>Discard</button></div>:null
}
