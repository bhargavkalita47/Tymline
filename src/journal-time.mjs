import {clock} from './model.mjs'

const valid=ms=>Number.isSafeInteger(ms)&&ms>0&&Number.isFinite(+new Date(ms))
export function journalTime(note){
  if(valid(note.created))return {ms:note.created,edited:false}
  // Prior versions generated the note ID from Date.now() in base 36.
  const prefix=/^([a-z0-9]{8,9})-[a-z0-9]{8}$/.exec(note.id)?.[1]
  const ms=prefix ? parseInt(prefix,36) : null
  if(valid(ms)&&ms>=Date.UTC(2020,0,1)&&(!valid(note.updated)||ms<=note.updated))
    return {ms,edited:false}
  return {ms:valid(note.updated)?note.updated:null,edited:true}
}
export function stamp(note,full){
  const {ms,edited}=journalTime(note)
  if(ms===null)return ''
  const local=new Date(ms)
  return (edited?'Edited ':'')+clock(local.getHours()*60+local.getMinutes(),full)
}
export function journalGroups(notes,selected){
  const groups=new Map()
  for(const note of notes){
    if(!groups.has(note.day))groups.set(note.day,[])
    groups.get(note.day).push(note)
  }
  for(const entries of groups.values())
    entries.sort((a,b)=>journalTime(b).ms-journalTime(a).ms)
  return [...groups].sort(([a],[b])=>a===b?0:a===selected?-1:b===selected?1:b.localeCompare(a))
}
