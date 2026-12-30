import {Notify} from './pieces'
import {Bell} from 'lucide-react'
import {Card,Finish,Button,Input} from './components/liquid-glass/finish'
import {useState,useMemo} from 'react'
import {Check,Trash2} from 'lucide-react'
import {colors,randomColor,uid,pretty,month,shift} from './model.mjs'
import {marksOn,amount,payments} from './life.mjs'
import {TimeField} from './controls.jsx'
import {clock,hhmm} from './model.mjs'
import {Choice,DateInput,Confirm} from './controls.jsx'

const kinds=['Subscription','EMI','Credit card','Rent','Utility bill','Birthday','Anniversary','Exam','Appointment','Deadline','Custom']
export function MarkForm({state,save,day,setDay,close,markId,today,toast,payment=false}){
  const [m,set]=useState(()=>state.marks?.find(e=>e.id===markId)||{id:uid(),from:day,title:'',kind:payment?'Subscription':'Custom',payment,unit:payment?'month':'once',step:1,color:randomColor(),paid:{},alert:null})
  const [del,ask]=useState(false)
  const [custom,customize]=useState(m.step!==1)
  const [error,warn]=useState('')
  const patch=p=>{warn('');set({...m,...p})}
  function submit(remove){
    const old=state.marks?.find(e=>e.id===markId)
    const same=old?.alert===m.alert&&old?.from===m.from&&old?.minute===m.minute
    if(!remove&&!same&&m.alert!=null&&m.unit==='once'&&+new Date(shift(m.from,-m.alert)+'T'+hhmm(m.minute??540))<=Date.now()){
      warn('This notification time has passed. Choose a later date or time.');return
    }
    if(!remove&&!m.title.trim()&&m.kind==='Custom'){warn('Add a reminder name');return}
    if(!remove&&(!Number.isInteger(+m.step)||+m.step<1||+m.step>365)){warn('Choose an interval from 1 to 365.');return}
    const next={...m,step:+m.step,title:m.title.trim()||m.kind}
    save({...state,marks:[...(state.marks||[]).filter(e=>e.id!==m.id),...remove?[]:[next]]})
    if(!remove&&(!markId||m.from!==state.marks.find(e=>e.id===markId).from))setDay(m.from)
    close()
    toast(remove?'Removed from calendar':'Saved to calendar')
  }
  function notify(on){
    const now=new Date()
    const suggested=Math.min(1439,Math.max(540,Math.ceil((now.getHours()*60+now.getMinutes()+10)/5)*5))
    patch({alert:on?0:null,minute:m.minute??(m.from===today?suggested:540)})
  }
  return <form onSubmit={e=>{e.preventDefault();if(!del&&(!e.nativeEvent.submitter||e.nativeEvent.submitter.matches('.primary')))submit(false)}}>
    <Input className="w-full" size="lg" aria-label={payment?'Payment name':'Reminder name'} placeholder={payment?'What is the payment for?':'What do you want to remember?'} value={m.title} maxLength={110} onValueChange={title=>patch({title})}/>
    <Choice label="Type" value={m.kind} options={(payment?kinds.slice(0,5):kinds.slice(5)).map(k=>[k,k])} change={kind=>{
      const i=kinds.indexOf(kind)
      customize(false)
      patch({kind,payment:i<5,unit:i<5?'month':i<7?'year':'once',step:1})
    }}/>
    <div className="picker-field">{m.unit==='once'?'Date':'Starts'}<DateInput day={m.from} setDay={from=>patch({from})}/></div>
    <Choice label="Repeat" value={custom?'custom':m.unit}
      options={Object.entries({once:'Never',day:'Daily',week:'Weekly',month:'Monthly',year:'Yearly',custom:'Custom…'})}
      change={v=>{customize(v==='custom');patch({unit:v==='custom'?'week':v,step:1})}}/>
    {custom&&<div className="field-row"><label>Every<Input className="w-full" clearable={false} required type="number" inputMode="numeric" min="1" max="365" value={String(m.step)} onValueChange={step=>patch({step})}/></label>
    <Choice label="Unit" value={m.unit} change={unit=>patch({unit})} options={['day','week','month','year'].map(u=>[u,u+(+m.step===1?'':'s')])}/></div>}
    {m.payment&&<label>Amount (₹)<Input className="w-full" clearable={false} placeholder="Optional" type="number" min="0" step=".01" value={m.amount??''} onValueChange={amount=>patch({amount})}/></label>}
    <Notify on={m.alert!=null} change={notify} detail={m.alert==null?'Choose a day and time':undefined}>
      <div className="field-row">
        <Choice label="When" value={m.alert} change={alert=>patch({alert})}
          options={[0,1,2,3,7,14].map(n=>[n,n?n+(n===1?' day before':' days before'):'Same day'])}/>
        <TimeField label="Notify at" value={m.minute??540} full={state.prefs.full} onChange={minute=>patch({minute})}/>
      </div>
    </Notify>
    {error&&<small role="alert" className="warn">{error}</small>}
    <details className="extras"><summary><span style={{background:colors[m.color]}}/>Colour</summary><div className="palette">{colors.map((c,i)=><button key={c} type="button" aria-label={c} style={{background:c}} onClick={()=>patch({color:i})}>{m.color===i&&<Check size={18}/>}</button>)}</div></details>
    {Object.keys(m.paid).length>0&&<details><summary>Payment history</summary>{Object.entries(m.paid).sort().reverse().map(([d,v])=><p key={d}>{d} · Paid {v.on} {v.amount&&amount(v.amount)}</p>)}</details>}
    {del?<Confirm label={payment?'Delete with history':'Delete reminder'} cancel={()=>ask(false)} action={()=>submit(true)}/>:<div className="actions">{markId&&<Button className="danger" type="button" aria-label={payment?'Delete payment':'Delete reminder'} onClick={()=>ask(true)}><Trash2 size={18}/></Button>}<button className="primary" data-glass-host=""><Finish tinted/>{markId?m.unit==='once'?'Save changes':'Save all dates':payment?'Add payment':'Add reminder'}</button></div>}
  </form>
}
export function Marks({state,day,save,today,open,setDay,monthly=true}){
  const first=day.slice(0,8)+'01'
  const upcoming=useMemo(()=>payments(state,first,shift(month(first,1),-1),today).filter(r=>r.upcoming),[first,state.marks,today])
  function toggle(e){
    const paid={...e.paid}
    if(paid[day])delete paid[day]
    else paid[day]={on:today,amount:e.amount||''}
    save({...state,marks:state.marks.map(v=>v.id===e.id?{...v,paid}:v)})
  }
  return <>
    {marksOn(state,day).map(e=><Card className="agenda-mark" key={e.id}>
      <button className="mark-info" onClick={()=>open(e.payment?'bill':'mark',e.id)}>
        <strong><i className="mark-colour" style={{background:colors[e.color]}}/>{e.title} {e.payment&&e.amount&&amount(e.paid[day]?.amount||e.amount)}</strong>
        <small>{e.payment?(e.paid[day]?'Paid':day<today?'Overdue':day===today?'Due today':'Payment due'):e.kind==='Custom'?'Reminder':e.kind}
          {e.alert!=null&&!e.paid[day]&&<> · <Bell size={12}/>{e.alert?e.alert+'d before · ':''}{clock(e.minute??540,state.prefs.full)}</>}</small>
      </button>
      {e.payment&&<Button size="sm" aria-pressed={!!e.paid[day]} onClick={()=>toggle(e)}>{e.paid[day]?'Paid ✓':'Mark paid'}</Button>}
    </Card>)}
    {monthly&&!!upcoming.length&&<details className="upcoming"><summary>{upcoming.length} upcoming {upcoming.length===1?'payment':'payments'} this month{upcoming.some(r=>r.e.amount)&&<> · {amount(upcoming.reduce((a,r)=>a+Number(r.e.amount||0),0))}{upcoming.some(r=>!r.e.amount)?' + unspecified':''}</>}</summary>
      {upcoming.map(({d,e})=><button key={e.id+d} className="life-line" onClick={()=>setDay(d)}>{pretty(d,{month:'short',day:'numeric'})} · {e.title}</button>)}</details>}
  </>
}
