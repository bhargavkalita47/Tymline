import {date,shift} from './model.mjs'

// Keep the native copy small. Neither journal text nor task notes belong in an alarm.
export function reminderData(s){
  const result=(s.marks||[]).filter(m=>m.alert!=null).map(m=>({
    id:m.id,title:m.title,from:m.from,unit:m.unit,step:m.step,minute:m.minute??540,
    alert:m.alert,kind:m.payment?'Payment':'Reminder',paid:Object.fromEntries(Object.keys(m.paid||{}).map(d=>[d,true]))
  }))
  for(const t of s.tasks){
    if(!t.notify)continue
    const paid={}
    for(const [d,ids] of Object.entries(s.skip))if(ids.includes(t.id))paid[d]=true
    if(!t.event)for(const [d,values] of Object.entries(s.log))if(values[t.id]>=(t.goal??1))paid[d]=true
    const rule={id:t.id,title:t.title,minute:t.time??t.notifyTime??540,alert:0,step:1,
      kind:t.major?'Time block':t.event?'Event':'Task',paid,breaks:t.breaks,
      until:[t.until,t.archived].filter(Boolean).sort()[0]}
    if(!t.days.length)result.push({...rule,from:t.from,unit:'once'})
    else for(const weekday of new Set(t.days)){
      const from=shift(t.from,(7+weekday-date(t.from).getDay())%7)
      if(!rule.until||from<rule.until)result.push({...rule,from,unit:'week'})
    }
  }
  return result
}
