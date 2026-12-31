export const native=globalThis.window?.TymlineFeedback
let enabled=true,last=-Infinity
export function feedback(on){enabled=on}
export function pulse(kind=0){
  if(!native||!enabled)return
  const now=performance.now()
  if(now-last<(kind===2?36:40))return
  last=now
  native.pulse(kind)
}
if(native){
  document.addEventListener('click',e=>{
    const el=e.target.closest?.('button,[role=button],[role=option],[role=switch],[role=tab]')
    if(!el||el.disabled||el.matches('.recorder,.tick,.arc,[type=submit],[role=tab],[aria-disabled=true]'))return
    if(el.matches('[role=switch]'))pulse(el.getAttribute('aria-checked')==='true'?5:4)
    else if(el.matches('.day,.palette button,.days button,[role=option],.filter-option'))pulse(2)
    else pulse(el.matches('.primary,.todo-check')?1:0)
  },true)
}
const record=x=>x&&typeof x==='object'&&!Array.isArray(x)
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x
const minute=n=>Number.isInteger(n)&&n>=0&&n<1440
const text=x=>typeof x==='string'
const id=x=>text(x)&&/^[a-zA-Z0-9_-]{1,128}$/.test(x)&&!(x in Object.prototype)
export function parseBackup(raw){
  const b=JSON.parse(raw)
  const rows=(a,ok)=>Array.isArray(a)&&a.every(ok)
  const map=(a,ok)=>record(a)&&Object.entries(a).every(([k,v])=>day(k)&&ok(v))
  const named=t=>record(t)&&id(t.id)&&text(t.title)&&Number.isInteger(t.color)&&t.color>=0&&t.color<7
  const live=t=>named(t)&&Number.isSafeInteger(t.start)&&Number.isFinite(+new Date(t.start))
  const amount=n=>n==null||text(n)&&Number.isFinite(+n)&&+n>=0
  if(b?.version!==2||!record(b.prefs)||
    (b.prefs.hidden!=null&&!rows(b.prefs.hidden,i=>[0,1,2].includes(i)))||
    (b.running!=null&&!live(b.running))||
    (b.activities!=null&&!rows(b.activities,t=>live(t)&&Number.isSafeInteger(t.end)&&t.end>t.start&&Number.isFinite(+new Date(t.end))))||
    (b.marks!=null&&!rows(b.marks,m=>named(m)&&day(m.from)&&text(m.kind)&&amount(m.amount)&&
      ['once','day','week','month','year'].includes(m.unit)&&Number.isInteger(m.step)&&m.step>0&&m.step<=365&&
      (m.minute==null||minute(m.minute))&&
      [null,0,1,2,3,7,14].includes(m.alert)&&map(m.paid,v=>record(v)&&day(v.on)&&amount(v.amount))))||
    !rows(b.tasks,t=>named(t)&&(t.seriesId==null||id(t.seriesId))&&(t.until==null||day(t.until))&&(t.archived==null||day(t.archived))&&text(t.title)&&day(t.from)&&rows(t.days,n=>Number.isInteger(n)&&n>=0&&n<7)
      &&(t.notify==null||typeof t.notify==="boolean")&&(t.notifyTime==null||minute(t.notifyTime))
      &&(t.time===null||Number.isInteger(t.time)&&t.time>=0&&t.time<1440)
      &&Number.isInteger(t.len)&&t.len>=5&&t.len<=1440&&Number.isInteger(t.color)
      &&(!t.breaks||rows(t.breaks,p=>Array.isArray(p)&&p.length===2&&p.every(day)))
      &&(t.notes==null||text(t.notes)))||
    new Set(b.tasks.map(t=>t.id)).size!==b.tasks.length||
    !rows(b.notes,n=>id(n.id)&&day(n.day)&&text(n.title)&&rows(n.blocks,v=>id(v.id)&&text(v.text)&&
      ['text','bullet','todo','heading','quote','divider'].includes(v.kind))&&n.blocks.length)||
    !map(b.log,v=>record(v)&&Object.values(v).every(Number.isFinite))||
    !map(b.skip,v=>rows(v,id))||!map(b.sleep,v=>Number.isFinite(v.diff)&&text(v.bed)&&text(v.wake))||
    (b.marked&&!map(b.marked,v=>v===true)))throw Error('Invalid backup')
  return b
}
