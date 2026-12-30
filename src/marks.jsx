import {useState,useMemo} from 'react'
import {Check,Trash2} from 'lucide-react'
import {colors,randomColor,uid,pretty,month,shift} from './model.mjs'
import {marksOn,amount,payments} from './life.mjs'
import {native} from './mobile.mjs'
import {DateInput,Confirm} from './controls.jsx'

const kinds=['Subscription','EMI','Credit card','Rent','Utility bill','Birthday','Anniversary','Exam','Appointment','Deadline','Custom']
export function MarkForm({state,save,day,setDay,close,markId,today,toast}){
  const [m,set]=useState(()=>state.marks?.find(e=>e.id===markId)||{id:uid(),from:day,title:'',kind:'Custom',payment:false,unit:'once',step:1,color:randomColor(),paid:{},alert:null})
  const [del,ask]=useState(false)
  const patch=p=>set({...m,...p})
  function submit(remove){
    if(!remove&&m.alert!=null)native?.permission?.()
    const next={...m,step:+m.step,title:m.title.trim()||m.kind}
    save({...state,marks:[...(state.marks||[]).filter(e=>e.id!==m.id),...remove?[]:[next]]})
    if(!remove&&(!markId||m.from!==state.marks.find(e=>e.id===markId).from))setDay(m.from)
    close()
    if(!remove&&m.alert!=null&&!native?.reminders)toast('Reminders require the Android app')
  }
  return <form onSubmit={e=>{e.preventDefault();submit(false)}}>
    <input aria-label="Label" placeholder="Label" value={m.title} maxLength={110} onChange={e=>patch({title:e.target.value})}/>
    <div className="field-row"><label>Type<select value={m.kind} onChange={e=>{
      const kind=e.target.value,i=kinds.indexOf(kind)
      patch({kind,payment:i<5,unit:i<5?'month':i<7?'year':'once',step:1})
    }}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
    <div className="picker-field">First date<DateInput day={m.from} setDay={from=>patch({from})}/></div></div>
    <div className="field-row"><label>Repeat<select value={m.unit} onChange={e=>patch({unit:e.target.value,step:1})}>
      {Object.entries({once:'Once',day:'Days',week:'Weeks',month:'Months',year:'Years'}).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      {m.unit!=='once'&&<label>Every ({m.unit}s)<input required type="number" min="1" max="365" value={m.step} onChange={e=>patch({step:e.target.value})}/></label>}</div>
    <div className="field-row">
    {m.payment&&<label>Amount (₹)<input placeholder="Optional" type="number" min="0" step=".01" value={m.amount??''} onChange={e=>patch({amount:e.target.value})}/></label>}
    <label>Reminder · 9 AM<select value={m.alert??''} onChange={e=>patch({alert:e.target.value===''?null:+e.target.value})}>
      <option value="">Off</option>{[0,1,2,3,7,14].map(n=><option key={n} value={n}>{n?n+'d before':'Same day'}</option>)}</select></label></div>
    <div className="palette">{colors.map((c,i)=><button key={c} type="button" aria-label={c} style={{background:c}} onClick={()=>patch({color:i})}>{m.color===i&&<Check size={18}/>}</button>)}</div>
    {Object.keys(m.paid).length>0&&<details><summary>Payment history</summary>{Object.entries(m.paid).sort().reverse().map(([d,v])=><p key={d}>{d} · Paid {v.on} {v.amount&&amount(v.amount)}</p>)}</details>}
    {del?<Confirm label="Delete series and history" cancel={()=>ask(false)} action={()=>submit(true)}/>:<div className="actions">{markId&&<button className="danger" type="button" aria-label="Delete mark" onClick={()=>ask(true)}><Trash2 size={18}/></button>}<button className="primary">{markId?'Save series':'Mark date'}</button></div>}
  </form>
}
export function Marks({state,day,save,today,open,setDay}){
  const first=day.slice(0,8)+'01'
  const upcoming=useMemo(()=>payments(state,first,shift(month(first,1),-1),today).filter(r=>r.upcoming),[first,state.marks,today])
  function toggle(e){
    const paid={...e.paid}
    if(paid[day])delete paid[day]
    else paid[day]={on:today,amount:e.amount||''}
    save({...state,marks:state.marks.map(v=>v.id===e.id?{...v,paid}:v)})
  }
  return <>
    {marksOn(state,day).map(e=><div className="life-line" key={e.id}><button style={{color:colors[e.color]}} onClick={()=>open('mark',e.id)}>{e.title} {e.payment&&e.amount&&amount(e.paid[day]?.amount||e.amount)}</button>
      {e.payment&&<button aria-pressed={!!e.paid[day]} onClick={()=>toggle(e)}>{e.paid[day]?'Paid':'Unpaid'}</button>}</div>)}
    {!!upcoming.length&&<details className="upcoming"><summary>{upcoming.length} upcoming this month · {amount(upcoming.reduce((a,r)=>a+Number(r.e.amount||0),0))}{upcoming.some(r=>!r.e.amount)?' + unspecified':''}</summary>
      {upcoming.map(({d,e})=><button key={e.id+d} className="life-line" onClick={()=>setDay(d)}>{pretty(d,{month:'short',day:'numeric'})} · {e.title}</button>)}</details>}
  </>
}
