export const native=globalThis.window?.TymlineFeedback
let enabled=true,last=-Infinity
export function feedback(on){enabled=on}
export function pulse(kind=0){
  if(!native||!enabled)return
  const now=performance.now()
  if(now-last<(kind===2?62:40))return
  last=now
  native.pulse(kind)
}
if(native){
  document.addEventListener('click',e=>{
    const el=e.target.closest?.('button,[role=button],[role=option],[role=switch],[role=tab]')
    if(!el||el.disabled||el.matches('.tick,.arc,[type=submit],[role=tab],[aria-disabled=true]'))return
    if(el.matches('[role=switch]'))pulse(el.getAttribute('aria-checked')==='true'?5:4)
    else if(el.matches('.day,.palette button,.days button,[role=option],.filter-option'))pulse(2)
    else pulse(el.matches('.primary,.todo-check')?1:0)
  },true)
}
const record=x=>x&&typeof x==='object'&&!Array.isArray(x)
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))
const text=x=>typeof x==='string'
const id=x=>text(x)&&/^[a-zA-Z0-9_-]{1,128}$/.test(x)&&!(x in Object.prototype)
export function parseBackup(raw){
  const b=JSON.parse(raw)
  const rows=(a,ok)=>Array.isArray(a)&&a.every(ok)
  const map=(a,ok)=>record(a)&&Object.entries(a).every(([k,v])=>day(k)&&ok(v))
  if(b?.version!==2||!record(b.prefs)||
    !rows(b.tasks,t=>id(t.id)&&text(t.title)&&day(t.from)&&rows(t.days,n=>Number.isInteger(n)&&n>=0&&n<7)
      &&(t.time===null||Number.isInteger(t.time)&&t.time>=0&&t.time<1440)
      &&Number.isInteger(t.len)&&t.len>=5&&t.len<=1440&&Number.isInteger(t.color)
      &&(!t.breaks||rows(t.breaks,p=>Array.isArray(p)&&p.length===2&&p.every(day)))
      &&(t.notes==null||text(t.notes)))||
    !rows(b.notes,n=>id(n.id)&&day(n.day)&&text(n.title)&&rows(n.blocks,v=>id(v.id)&&text(v.text)&&
      ['text','bullet','todo','heading','quote','divider'].includes(v.kind))&&n.blocks.length)||
    !map(b.log,v=>record(v)&&Object.values(v).every(Number.isFinite))||
    !map(b.skip,v=>rows(v,id))||!map(b.sleep,v=>Number.isFinite(v.diff)&&text(v.bed)&&text(v.wake))||
    (b.marked&&!map(b.marked,v=>v===true)))throw Error('Invalid backup')
  return b
}
