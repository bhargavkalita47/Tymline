import {date,shift} from './model.mjs'

// Keep the native copy small. Neither journal text nor task notes belong in an alarm.
export function reminderData(s){
  const result=(s.marks||[]).filter(m=>m.alert!=null).map(m=>({
    id:m.id,title:m.title,from:m.from,...(m.until?{until:m.until}:{}),unit:m.unit,step:m.step,minute:m.minute??540,
    alert:m.alert,kind:m.payment?'Payment':'Reminder',paid:Object.fromEntries(Object.keys(m.paid||{}).map(d=>[d,true]))
  }))
  const enabled=new Map()
  for(const t of s.tasks)if(t.notify)enabled.set(t.id,{t,paid:{}})
  if(!enabled.size)return result
  // Visit each recorded exception once, preserving skip-before-completion order.
  for(const d of Object.keys(s.skip))for(const id of s.skip[d]){
    const item=enabled.get(id)
    if(item)item.paid[d]=true
  }
  for(const d of Object.keys(s.log)){
    const values=s.log[d]
    for(const id of Object.keys(values)){
      const item=enabled.get(id)
      if(item&&!item.t.event&&values[id]>=(item.t.goal??1))item.paid[d]=true
    }
  }
  for(const {t,paid} of enabled.values()){
    const rule={id:t.id,title:t.title,minute:t.time??t.notifyTime??540,alert:0,step:1,
      kind:t.major?'Time block':t.event?'Event':'Task',paid,breaks:t.breaks,
      until:[t.until,t.archived].filter(Boolean).sort()[0]}
    if(!t.days.length)result.push({...rule,from:t.from,unit:'once'})
    else {
      const startDay=date(t.from).getDay()
      for(const weekday of new Set(t.days)){
        const from=shift(t.from,(7+weekday-startDay)%7)
        if(!rule.until||from<rule.until)result.push({...rule,from,unit:'week'})
      }
    }
  }
  return result
}
