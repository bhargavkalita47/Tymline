import {Palette,NotesField} from './pieces'
import {KeepDraft,useDraft} from './drafts'
import {FormError,Notify} from './pieces'
import {Bell,ChevronDown} from 'lucide-react'
import {Card,Finish,Button,Input} from './components/liquid-glass/finish'
import {useState,useMemo} from 'react'
import {Trash2} from 'lucide-react'
import {colors,randomColor,uid,pretty,month,shift} from './model.mjs'
import {due,marksOn,amount,payments} from './life.mjs'
import {TimeField,useOutside} from './controls.jsx'
import {clock,hhmm} from './model.mjs'
import {Choice,DateInput,Confirm} from './controls.jsx'

const kinds=['Subscription','EMI','Credit card','Rent','Utility bill','Birthday','Anniversary','Exam','Appointment','Deadline','Custom']
export function MarkForm({state,save,day,setDay,close,markId,today,toast,payment=false}){
  const original=state.marks?.find(e=>e.id===markId)
  const draft=useDraft(day+'.'+(markId||(payment?'bill':'reminder')),original)
  const [initial]=useState(()=>original||{id:uid(),from:day,title:'',kind:payment?'Subscription':'Custom',payment,unit:payment?'month':'once',step:1,color:randomColor(),paid:{},alert:null})
  const [m,set]=useState(draft.resume?.m??initial)
  const [del,ask]=useState(false)
  useOutside(del,'.confirm',()=>ask(false))
  const [custom,customize]=useState(m.step!==1)
  const [error,warn]=useState('')
  const nameError=error==='Add a reminder name'
  const patch=p=>{warn('');set({...m,...p})}
  function submit(remove){
    const old=state.marks?.find(e=>e.id===markId)
    const same=old?.alert===m.alert&&old?.from===m.from&&old?.minute===m.minute
    if(!remove&&!same&&m.alert!=null&&m.unit==='once'&&+new Date(shift(m.from,-m.alert)+'T'+hhmm(m.minute??540))<=Date.now()){
      warn('This notification time has passed. Choose a later date or time.');return
    }
    if(!remove&&!m.title.trim()&&m.kind==='Custom'){warn('Add a reminder name');return}
    if(!remove&&(!Number.isInteger(+m.step)||+m.step<1||+m.step>365)){warn('Choose an interval from 1 to 365.');return}
    const until=m.unit==='once'?undefined:m.until
    if(!remove&&until&&m.from>=until)return warn('Choose a start before the repeat ends.')
    if(!remove&&Object.keys(m.paid).some(d=>!due({...m,until,step:+m.step},d)))
      return warn('This would hide paid dates. Keep the original schedule and start a new payment.')
    const next={...m,until,step:+m.step,title:m.title.trim()||m.kind}
    const updated={...state,marks:[...(state.marks||[]).filter(e=>e.id!==m.id),...remove?[]:[next]]}
    draft.clear();save(updated)
    if(!remove&&(!markId||m.from!==state.marks.find(e=>e.id===markId).from))setDay(m.from)
    close()
    if(remove)toast('Removed',updated,state)
  }
  function notify(on){
    const now=new Date()
    const suggested=Math.min(1439,Math.max(540,Math.ceil((now.getHours()*60+now.getMinutes()+10)/5)*5))
    patch({alert:on?0:null,minute:m.minute??(m.from===today?suggested:540)})
  }
  return <form className="edit-form" onSubmit={e=>{e.preventDefault();if(!del&&(!e.nativeEvent.submitter||e.nativeEvent.submitter.matches('.primary')))submit(false)}}>
    <div className="form-fields">
    <KeepDraft draft={draft} data={{m}} reset={()=>{set(initial);customize(initial.step!==1);warn('')}}/>
    <Input className="w-full" size="lg" aria-label={payment?'Payment name':'Reminder name'} placeholder="Name" aria-invalid={nameError} aria-describedby={nameError?"name-error":undefined} value={m.title} maxLength={110} onValueChange={title=>patch({title})}/>
    {nameError&&<FormError name>{error}</FormError>}
    <NotesField value={m.notes} change={notes=>patch({notes})}/>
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
    {markId&&m.unit!=='once'&&<div>
      {m.until&&<small>Last date · {pretty(shift(m.until,-1))}</small>}
      <Button type="button" size="sm" onClick={()=>patch({until:m.until?undefined:shift(day,1)})}>
        {m.until?'Resume repeat':'End after '+pretty(day)}
      </Button>
    </div>}
    {m.payment&&<label>Amount (₹)<Input className="w-full" clearable={false} placeholder="Optional" type="number" min="0" step=".01" value={m.amount??''} onValueChange={amount=>patch({amount})}/></label>}
    <Notify on={m.alert!=null} change={notify}>
      <div className="field-row">
        <Choice label="When" value={m.alert} change={alert=>patch({alert})}
          options={[0,1,2,3,7,14].map(n=>[n,n?n+(n===1?' day before':' days before'):'Same day'])}/>
        <TimeField label="Notify at" value={m.minute??540} full={state.prefs.full} onChange={minute=>patch({minute})}/>
      </div>
    </Notify>
    {error&&!nameError&&<FormError>{error}</FormError>}
    <Palette value={m.color} choose={i=>patch({color:i})}/>
    {Object.keys(m.paid).length>0&&<details><summary>Payment history</summary>{Object.entries(m.paid).sort().reverse().map(([d,v])=><p key={d}>{d} · Paid {v.on} {v.amount&&amount(v.amount)}</p>)}</details>}
    </div><div className="form-footer">
    {del?<Confirm label={payment?'Delete with history':'Delete reminder'} cancel={()=>ask(false)} action={()=>submit(true)}/>:<div className="actions">{markId&&<Button className="danger" type="button" aria-label={payment?'Delete payment':'Delete reminder'} onClick={()=>ask(true)}><Trash2 size={18}/></Button>}<button className="primary" data-glass-host=""><Finish tinted/>{markId?m.unit==='once'?'Save':'Save all dates':'Add'}</button></div>}
    </div>
  </form>
}
export function Marks({state,day,save,today,open,reminders=marksOn(state,day)}){
  function toggle(e){
    const paid={...e.paid}
    if(paid[day])delete paid[day]
    else paid[day]={on:today,amount:e.amount||''}
    save({...state,marks:state.marks.map(v=>v.id===e.id?{...v,paid}:v)})
  }
  return <>
    {reminders.map(e=><Card className="agenda-mark" key={e.id}>
      <button className="mark-info" onClick={()=>open(e.payment?'bill':'mark',e.id)}>
        <strong><i className="mark-colour" style={{background:colors[e.color]}}/>{e.title} {e.payment&&(e.paid[day]?.amount??e.amount)&&amount(e.paid[day]?.amount??e.amount)}</strong>
        {!e.paid[day]&&(e.payment||e.alert!=null||(e.kind!=='Custom'&&e.kind!==e.title))&&<small>
          {e.payment?(day<today?'Overdue':day===today?'Due today':'Payment due'):e.kind!=='Custom'&&e.kind!==e.title?e.kind:null}
          {e.alert!=null&&<><Bell size={12}/>{e.alert?e.alert+'d before · ':''}{clock(e.minute??540,state.prefs.full)}</>}</small>}
      </button>
      {e.payment&&<Button size="sm" aria-pressed={!!e.paid[day]} onClick={()=>toggle(e)}>{e.paid[day]?'Paid ✓':'Mark paid'}</Button>}
    </Card>)}
  </>
}

export function UpcomingPayments({state,first,today,setDay}){
  const upcoming=useMemo(()=>payments(state,first,shift(month(first,1),-1),today).filter(r=>r.upcoming),[first,state.marks,today])
  if(!upcoming.length)return null
  const known=upcoming.filter(r=>r.e.amount)
  const total=known.reduce((sum,r)=>sum+Number(r.e.amount),0)
  return <details className="month-bills">
    <summary>
      <span>{pretty(first,{month:'long'})} payments</span>
      <strong>{known.length===upcoming.length?amount(total):upcoming.length+' due'}</strong>
      <ChevronDown size={16}/>
    </summary>
    {upcoming.map(({d,e})=><button key={e.id+d} onClick={ev=>{
      ev.currentTarget.closest('details').open=false
      setDay(d)
      requestAnimationFrame(()=>document.querySelector('.agenda-head')?.scrollIntoView({block:'start'}))
    }}>
      <time dateTime={d}>{pretty(d,{month:'short',day:'numeric'})}</time>
      <span>{e.title}</span>{e.amount&&<strong>{amount(e.amount)}</strong>}
    </button>)}
  </details>
}
